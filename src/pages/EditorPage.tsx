import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLocalizedNavigate } from '../routing';
import { LocalizedLink } from '../routing';
import {
  useAnalyze,
  useCharacter,
  useDescribe,
  useGenerate,
  useGeneration,
  useUpdateCharacter,
} from '@sudobility/characterbuilder_client';
import {
  composeAnimalPrompt,
  composePrompt,
  featureGroupsFor,
  IMPLEMENTED_ANIMAL_SPECIES,
  useDraft,
  useDraftStore,
} from '@sudobility/characterbuilder_lib';
import {
  ANIMAL_SIZES,
  EXPRESSIONS,
  HEALTH_STATES,
  IMAGE_SIZES,
  SHOTS,
  animalBreeds,
  isAnimalKind,
  isOtherAnimalKind,
  visualStyleGroups,
  type AnimalDemographics,
  type AnimalSpecies,
  DEFAULT_LOOKALIKE_LEVEL,
  type CharacterKind,
  type LookalikeLevel,
  type CharacterSpec,
  type Demographics,
  type FaceSpec,
} from '@sudobility/characterbuilder_types';
import { isInsufficientCredits } from '@sudobility/characterbuilder_client';
import { usePaywall } from '../features/credits/PaywallDialog';
import { FaceSpecGroupCard } from '@sudobility/characterbuilder_ui';
import { AncestryPicker, LookalikeLevelPicker } from '@sudobility/characterbuilder_ui';
import { pathLabel } from '@sudobility/characterbuilder_lib';
import { ConnectedImageTile as ImageTile } from '../components/ConnectedImageTile';
import { GalleryPage } from './GalleryPage';
import { BreadcrumbBuilder } from '../routing';
import { useSetPageConfig } from '@sudobility/building_blocks';
import { fileToDownscaledDataUrl } from '@sudobility/characterbuilder_lib';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Checkbox,
  Heading,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Text,
  TextArea,
} from '../ui';

import { lookalikeAttributeEdits, lookalikeCues, lookalikePrompt } from '@sudobility/characterbuilder_lib';
import { lookalikePickerText } from '../features/generation/lookalikePickerText';
import { ApprovedHead, HeadBuilder, HairstylePicker } from '@sudobility/characterbuilder_ui';
import { useHeadDraft } from '@sudobility/characterbuilder_lib';

const COUNTS = Array.from({ length: 10 }, (_, i) => String(i + 1));
// "Look" 1..10 → conformity 0.1..1.0: the fraction of unset traits cast to the
// most common ("beautiful") value for the demographic; the rest are sampled for
// variety. 'Any' = natural (no typicality bias). 10 = the most typical face.
const LOOK_NATURAL = 'Any';
const LOOK_OPTIONS = [LOOK_NATURAL, ...Array.from({ length: 10 }, (_, i) => String(i + 1))];
const lookValue = (conformity: number | undefined) =>
  conformity && conformity > 0 ? String(Math.round(conformity * 10)) : LOOK_NATURAL;
// 'auto' = let the caster decide (Radix Select forbids an empty-string value).
const HEALTH_OPTIONS = ['auto', ...HEALTH_STATES];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Character type picker: Human + every implemented animal species + "Other animal".
const KIND_OPTIONS: { value: CharacterKind; label: string }[] = [
  { value: 'human', label: 'Human' },
  ...IMPLEMENTED_ANIMAL_SPECIES.map((s) => ({
    value: s,
    label: s === 'other' ? 'Other animal' : cap(s),
  })),
];
const ANY = 'Any';
const SIZE_OPTIONS = [ANY, ...ANIMAL_SIZES];

function ParamSelect(props: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label>{props.label}</Label>
      <Select value={props.value} onValueChange={props.onChange}>
        <SelectTrigger className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {props.options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface GuidedSetup {
  description: string;
  ancestryPath: string[];
  breed: string;
  size: string;
  photoDataUrl: string | null;
  photoTraits: Record<string, unknown>;
  lookalikeLevel: LookalikeLevel | null;
  specifiedAttributes: ReadonlySet<string>;
}

export function EditorPage({ guidedSetup }: { guidedSetup?: GuidedSetup }) {
  const { id } = useParams();
  const { navigate } = useLocalizedNavigate();
  const store = useDraftStore();
  const { data: character } = useCharacter(id);

  const spec = useDraft((s) => s.spec);
  const params = useDraft((s) => s.params);
  const meta = useDraft((s) => s.meta);
  const characterId = useDraft((s) => s.characterId);
  const kind = useDraft((s) => s.kind);
  const animal = isAnimalKind(kind);
  const isOther = isOtherAnimalKind(kind);

  const fromStyle = guidedSetup !== undefined;
  const groups = useMemo(() => featureGroupsFor(kind), [kind]);
  const WIZARD_STEPS = useMemo(() => {
    const attributes = groups.map((g) => ({ id: g.id, title: g.title }));
    const artStyleStep = { id: 'art-style', title: 'Art Style' };
    return [
      { id: 'describe', title: 'Describe the character' },
      ...(fromStyle ? [artStyleStep, ...attributes] : [...attributes, artStyleStep]),
      ...(animal ? [] : [{ id: 'head-3d', title: 'Build 3D Head' }]),
      { id: 'generate', title: 'Generate' },
    ];
  }, [animal, fromStyle, groups]);
  const LAST_STEP = WIZARD_STEPS.length - 1;
  // The feature group whose `extra` slot hosts the demographic/breed picker.
  const demoGroupId = animal ? 'animal-basics' : 'demographics';

  // Own the full content height so the step content scrolls in its own pane while
  // the Back/Next bar stays pinned to the bottom of the content area (above the
  // footer). We re-add the centered column + horizontal padding ourselves.
  useSetPageConfig({
    layoutMode: 'full',
    maxWidth: 'full',
    contentPadding: 'none',
    scrollable: false,
  });

  // Name the `/characters/:id` breadcrumb with the character's name instead of
  // the raw id (the editor is the one place that knows it).
  const crumbName = character?.name ?? undefined;
  useEffect(() => {
    if (!id) return;
    const path = `/characters/${id}`;
    const builder = BreadcrumbBuilder.getInstance();
    builder.setDynamicTitle(path, crumbName ?? 'Character');
    return () => builder.clearDynamicTitle(path);
  }, [id, crumbName]);

  // The standalone creation flow unlocks each tab as the user advances.
  // Existing characters and the guided handoff can review every group directly.
  const firstStep = fromStyle ? 2 : 0;
  const [step, setStep] = useState(firstStep);
  const [maxStep, setMaxStep] = useState(id || fromStyle ? LAST_STEP : firstStep);
  useEffect(() => {
    if (id || fromStyle) setMaxStep(LAST_STEP);
  }, [id, fromStyle, LAST_STEP]);
  const goNext = () =>
    setStep((s) => {
      const n = Math.min(s + 1, LAST_STEP);
      setMaxStep((m) => Math.max(m, n));
      return n;
    });
  const goBack = () => setStep((s) => Math.max(0, s - 1));

  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const openPaywall = usePaywall();
  const [health, setHealth] = useState<string>('auto');
  // Hierarchical ancestry selection (node ids from the taxonomy root down). An empty
  // path = "any". `mix` adds a second heritage for a half-and-half person.
  const [ancestryPath, setAncestryPath] = useState<string[]>(guidedSetup?.ancestryPath ?? []);
  const [mixEnabled, setMixEnabled] = useState<boolean>(false);
  const [ancestryPath2, setAncestryPath2] = useState<string[]>([]);
  // Animal demographics: breed (phenotype overlay) + optional size override.
  const [breed, setBreed] = useState<string>(guidedSetup?.breed ?? ANY);
  const [size, setSize] = useState<string>(guidedSetup?.size ?? ANY);
  const [description, setDescription] = useState(guidedSetup?.description ?? '');
  const [readDescription, setReadDescription] = useState(guidedSetup?.description.trim());
  const [describeError, setDescribeError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // The uploaded headshot guides resemblance when lookalike is on.
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(guidedSetup?.photoDataUrl ?? null);
  const [photoTraits, setPhotoTraits] = useState(guidedSetup?.photoTraits ?? {});
  const [lookalikeLevel, setLookalikeLevel] = useState<LookalikeLevel | null>(guidedSetup?.lookalikeLevel ?? null);
  const [styleGroupId, setStyleGroupId] = useState(() =>
    visualStyleGroups.find((group) => group.styles.some((style) => style.id === params.artStyle))?.id
      ?? visualStyleGroups[0]!.id
  );

  const generate = useGenerate();
  const describe = useDescribe();
  const analyze = useAnalyze();
  const update = useUpdateCharacter();

  // Generation is an async job: poll the returned id until it finishes.
  const { data: job } = useGeneration(jobId ?? undefined);
  const jobActive =
    !!jobId && job?.status !== 'succeeded' && job?.status !== 'failed';

  // Sync the draft to the route: load a saved character, or reset for /new.
  useEffect(() => {
    if (id && character && store.getState().characterId !== id) {
      store.getState().load(character);
    }
    if (!id && store.getState().characterId !== null) {
      store.getState().reset();
    }
  }, [id, character, store]);

  // The draft store restores immutable spec snapshots for undo and redo.
  const [specifiedBySpec] = useState(() => new WeakMap<CharacterSpec, ReadonlySet<string>>([
    [store.getState().spec, guidedSetup?.specifiedAttributes ?? new Set()],
  ]));
  const [specifiedOptions, setSpecifiedOptions] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const markOption = (key: string) =>
    setSpecifiedOptions((keys) => new Set([...keys, key]));
  const changeSpec = useCallback((change: () => void, keys: readonly string[] = []) => {
    const before = store.getState().spec;
    change();
    specifiedBySpec.set(
      store.getState().spec,
      new Set([...(specifiedBySpec.get(before) ?? []), ...keys])
    );
  }, [specifiedBySpec, store]);

  const set = useCallback((key: string, value: unknown) => {
    changeSpec(() => store.getState().setFeature(key, value), [key]);
  }, [changeSpec, store]);
  const explicitlySpecified = specifiedBySpec.get(spec);
  const draftTraits = spec as Record<string, unknown>;
  const photoPrefillCount = groups.flatMap((item) => item.features).filter(({ key }) => {
    const value = draftTraits[key];
    return Object.hasOwn(photoTraits, key) && !explicitlySpecified?.has(key) &&
      value != null && value !== '' && (!Array.isArray(value) || value.length > 0);
  }).length;

  const count = Number(params.count ?? 1);
  const prompt = useMemo(
    () =>
      animal
        ? composeAnimalPrompt(kind as AnimalSpecies, spec as Record<string, unknown>, {
            pose: params.shot,
            expression: params.expression,
          })
        : composePrompt(spec as FaceSpec, params),
    [spec, params, animal, kind]
  );

  // The demographics the Health / Sub-population controls describe (shared by
  // the generate flow and the describe-to-spec helper).
  const buildDemographics = (): Demographics => {
    const demographics: Demographics = {};
    if (health && health !== 'auto')
      demographics.health = health as Demographics['health'];
    const primary = pathLabel(ancestryPath);
    const secondary = pathLabel(ancestryPath2);
    if (mixEnabled && primary && secondary) {
      // Half-and-half: the caster resolves a concrete leaf on each side and
      // inherits every trait from one randomly-chosen parent.
      demographics.mix = [{ subPopulation: primary }, { subPopulation: secondary }];
    } else if (primary) {
      // A single heritage; a stem (e.g. "Asian") descends to a random sub-population.
      demographics.subPopulation = primary;
    }
    return demographics;
  };

  /** Animal demographics: the species plus optional breed/size overrides. */
  const buildAnimalDemographics = (): AnimalDemographics => {
    const demo: AnimalDemographics = { species: kind as AnimalSpecies };
    if (breed !== ANY) demo.breed = breed;
    if (size !== ANY) demo.size = size as AnimalDemographics['size'];
    return demo;
  };

  /** The demographics object for the current kind (human or animal). */
  const demographicsForKind = (): Demographics | AnimalDemographics =>
    animal ? buildAnimalDemographics() : buildDemographics();

  /**
   * Leaving the describe step: if the user wrote a description, translate it to
   * structured traits and merge them over the draft (one undo step) BEFORE
   * advancing — so pressing Next does the "suggest traits" work automatically.
   * A failure (or empty text) is non-fatal: we still advance so the user can set
   * the traits by hand in the following steps.
   */
  const onNextFromDescribe = async () => {
    const text = description.trim();
    if (text && text !== readDescription && !describe.isPending) {
      setDescribeError(null);
      try {
        const demo = demographicsForKind();
        const { spec: inferred } = await describe.mutateAsync({
          description: text,
          kind,
          ...(Object.keys(demo).length > 0 ? { demographics: demo } : {}),
        });
        const keys = Object.keys(inferred);
        if (keys.length > 0)
          changeSpec(() => store.getState().mergeSpec(inferred as Record<string, unknown>), keys);
        if (fromStyle) setReadDescription(text);
      } catch (e) {
        setDescribeError(
          e instanceof Error ? e.message : 'Could not read the description'
        );
      }
    }
    goNext();
  };

  /**
   * Analyze-from-photo: downscale the chosen headshot, send it to the vision
   * endpoint, and merge the read traits over the draft (one undo step).
   */
  const onPhoto = async (file: File | undefined) => {
    if (!file || analyze.isPending) return;
    setPhotoError(null);
    try {
      const image = await fileToDownscaledDataUrl(file);
      // Keep the upload visible while its attributes are analyzed.
      setPhotoDataUrl(image);
      setPhotoTraits({});
      const demo = demographicsForKind();
      const { spec: read } = await analyze.mutateAsync({
        image,
        kind,
        ...(Object.keys(demo).length > 0 ? { demographics: demo } : {}),
      });
      setPhotoTraits(read);
      if (Object.keys(read).length === 0) {
        setPhotoError('No traits could be read from that photo.');
        return;
      }
      const specified = specifiedBySpec.get(store.getState().spec);
      const inferred = Object.fromEntries(
        Object.entries(read).filter(([key]) => !specified?.has(key))
      );
      if (Object.keys(inferred).length > 0)
        changeSpec(() => store.getState().mergeSpec(inferred));
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not read the photo');
    }
  };

  const clearPhoto = () => {
    setPhotoDataUrl(null);
    setPhotoTraits({});
    setLookalikeLevel(null);
    setPhotoError(null);
  };

  // Use the same resolved traits for the mesh and every portrait in this batch.
  const humanDemo = animal ? undefined : buildDemographics();
  const head = useHeadDraft(humanDemo ? {
    spec: spec as FaceSpec, demographics: humanDemo, conformity: params.conformity,
  } : undefined);
  const { previewSpec: resolvedHeadSpec, approvedReference } = head;

  const onGenerate = async () => {
    setError(null);
    setJobId(null);
    if (!animal && !approvedReference) {
      setStep(WIZARD_STEPS.findIndex((item) => item.id === 'head-3d'));
      return;
    }
    const demographics = demographicsForKind();
    const level = photoDataUrl ? lookalikeLevel : null;
    const cues = level ? lookalikeCues(animal, photoTraits) : [];

    // No up-front naming: a fresh /advanced run generates from the spec alone and
    // the images are named afterward (on the portrait screen). When editing a
    // saved character, persist the spec edits and keep the run associated with it.
    const cid = characterId ?? id;
    if (cid) {
      try {
        await update.mutateAsync({ id: cid, req: { spec: head.persistedSpec ?? spec } });
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not save the character');
        return;
      }
    }

    const originalPrompt = fromStyle || level ? description.trim() : '';
    const selectedAttributes = new Set([...(specifiedBySpec.get(spec) ?? []), ...specifiedOptions]);
    const imageDescription = level && !approvedReference
      ? lookalikePrompt(
          level,
          animal,
          originalPrompt,
          lookalikeAttributeEdits(
            groups,
            { ...spec, ...demographics, expression: params.expression },
            selectedAttributes
          ),
          cues,
          photoTraits.sex
        )
      : originalPrompt;

    generate.mutate(
      {
        kind,
        spec: resolvedHeadSpec ?? spec,
        params: { ...params, ...(level ? { lookalikeLevel: level } : {}) },
        approvedHead: approvedReference,
        ...(level && photoDataUrl ? { referenceImage: photoDataUrl } : {}),
        ...(cid ? { characterId: cid } : {}),
        ...(Object.keys(demographics).length > 0 ? { demographics } : {}),
        ...(imageDescription ? { description: imageDescription } : {}),
      },
      {
        onSuccess: (g) => setJobId(g.id),
        onError: (e) => {
          if (isInsufficientCredits(e)) {
            setError(null);
            openPaywall();
            return;
          }
          setError(e instanceof Error ? e.message : 'Generation failed');
        },
      }
    );
  };

  // Surface a failed job's error.
  useEffect(() => {
    if (job?.status === 'failed') setError(job.error ?? 'Generation failed');
  }, [job?.status, job?.error]);

  const stepId = WIZARD_STEPS[Math.min(step, LAST_STEP)]!.id;
  const group = groups.find((g) => g.id === stepId);
  const hairStep = !animal && group?.id === 'hair';
  const generating =
    generate.isPending || jobActive || update.isPending;
  const genLabel =
    update.isPending
      ? 'Saving…'
      : generate.isPending
        ? 'Enqueuing…'
        : jobActive
          ? job?.status === 'running'
            ? 'Rendering…'
            : 'Queued…'
          : `Generate (${count} credit${count > 1 ? 's' : ''})`;

  // App-owned control injected under the "Who they are" group: the hierarchical
  // demographic picker (+ optional second heritage for a mixed person).
  const ancestryExtra = (
    <div className="flex flex-col gap-2 border-t border-theme-border pt-4">
      <AncestryPicker label="Demographic" path={ancestryPath} onChange={(path) => {
        setAncestryPath(path);
        markOption('subPopulation');
      }} anyLabel="Any demographic" searchPlaceholder="Search country or region…" emptyMessage="No match" />
      <label className="flex items-center gap-2">
        <Checkbox checked={mixEnabled} onChange={setMixEnabled} />
        <Text as="span" size="sm">
          Mixed (blend two demographics)
        </Text>
      </label>
      {mixEnabled && (
        <AncestryPicker label="Mixed with" path={ancestryPath2} onChange={setAncestryPath2} anyLabel="Any demographic" searchPlaceholder="Search country or region…" emptyMessage="No match" />
      )}
      <Text as="p" size="xs" className="text-theme-text-secondary">
        Type to search, or pick a broad region — a region draws a random
        sub-population each image.
      </Text>
    </div>
  );

  // App-owned control injected under the animal "Basics" group: breed + size.
  // The open-ended "Other animal" has no breeds, so it shows size only.
  const animalDemoExtra = animal ? (
    <div className="flex flex-col gap-2 border-t border-theme-border pt-4">
      {!isOther && (
        <ParamSelect
          label="Breed"
          value={breed}
          options={[ANY, ...animalBreeds(kind as AnimalSpecies).map((b) => b.key)]}
          onChange={(value) => {
            setBreed(value);
            markOption('breed');
          }}
        />
      )}
      <ParamSelect label="Size" value={size} options={SIZE_OPTIONS} onChange={(value) => {
        setSize(value);
        markOption('size');
      }} />
      <Text as="p" size="xs" className="text-theme-text-secondary">
        {isOther
          ? 'Name the animal and describe it in the fields above; size is optional.'
          : 'Breed steers the look; leave it on Any to draw a breed each image.'}
      </Text>
    </div>
  ) : undefined;

  const demoExtra = animal ? animalDemoExtra : ancestryExtra;

  return (
    <div className="flex h-full min-h-0 w-full flex-1 flex-col">
      {/* The trait options and controls scroll in their own pane; the Back/Next
          bar below stays pinned to the bottom of the content area. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
      {/* Persistent header: global draft actions, on every step. No name is asked
          here — images are named afterward on their portrait screen. */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="crole">Role</Label>
          <Input
            id="crole"
            value={meta.role}
            placeholder="e.g. lead"
            onChange={(e) => store.getState().setMeta({ role: e.target.value })}
          />
        </div>
        <Button variant="outline" onClick={() => changeSpec(() => store.getState().randomizeMissing())}>
          Randomize missing
        </Button>
        <Button variant="ghost" onClick={() => store.getState().undo()}>
          Undo
        </Button>
        <Button variant="ghost" onClick={() => store.getState().redo()}>
          Redo
        </Button>
        {id && (
          <LocalizedLink to={`/sheets/${id}`}>
            <Button variant="secondary">Character sheets</Button>
          </LocalizedLink>
        )}
      </div>

      {photoDataUrl && photoPrefillCount > 0 && (
        <Text as="p" size="sm" className="text-theme-text-secondary">
          Photo prefilled {photoPrefillCount} editable {photoPrefillCount === 1 ? 'attribute' : 'attributes'}.
        </Text>
      )}
      {/* Step tabs */}
      <div className="flex flex-wrap gap-1 border-b border-theme-border pb-2">
        {WIZARD_STEPS.map((s, i) => (
          <Button
            key={s.id}
            size="sm"
            variant={i === step ? 'primary' : 'ghost'}
            disabled={i > maxStep}
            onClick={() => setStep(i)}
          >
            {s.title}
          </Button>
        ))}
      </div>

      {/* Step body */}
      {stepId === 'describe' && (
        <Card>
          <CardHeader>
            <Heading level={3} size="lg">
              Describe the character
            </Heading>
            <Text as="p" size="sm" className="text-theme-text-secondary">
              Write a few sentences and we'll fill in the traits when you press
              Next — it only sets what the description implies, so you can tweak
              the rest by hand. Leave it blank to set everything yourself.
            </Text>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              <ParamSelect
                label="Character type"
                value={kind}
                options={KIND_OPTIONS.map((o) => o.value)}
                onChange={(v) => store.getState().setKind(v as CharacterKind)}
              />
              <TextArea
                value={description}
                onChange={setDescription}
                rows={4}
                placeholder={
                  animal
                    ? 'e.g. A fluffy tricolor corgi puppy with large erect ears and a short coat.'
                    : 'e.g. A weathered fisherman in his 60s with deep-set grey eyes, a broad crooked nose, thick salt-and-pepper beard and sun-creased olive skin.'
                }
              />
              {describeError && (
                <Text as="span" size="sm" className="text-red-500">
                  {describeError}
                </Text>
              )}

              <div className="flex flex-wrap items-center gap-3 border-t border-theme-border pt-3">
                <Text as="span" size="sm" className="text-theme-text-secondary">
                  …or read the traits from a headshot:
                </Text>
                <label className="inline-flex cursor-pointer items-center rounded-md bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground hover:bg-secondary/80">
                  {analyze.isPending ? 'Analyzing…' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={analyze.isPending}
                    onChange={(e) => {
                      onPhoto(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                {photoError && (
                  <Text as="span" size="sm" className="text-red-500">
                    {photoError}
                  </Text>
                )}
              </div>

              {photoDataUrl && (
                <div className="flex flex-col gap-2 rounded-md border border-theme-border bg-theme-bg-secondary p-3">
                  <div className="flex items-start gap-3">
                    <img
                      src={photoDataUrl}
                      alt="uploaded reference"
                      className="h-16 w-16 shrink-0 rounded object-cover"
                    />
                    <div className="flex flex-col gap-2">
                      <label className="flex items-center gap-2">
                        <Checkbox
                          checked={lookalikeLevel !== null}
                          onChange={(enabled) => setLookalikeLevel(enabled ? DEFAULT_LOOKALIKE_LEVEL : null)}
                        />
                        <Text as="span" size="sm" className="font-medium">
                          Create lookalike
                        </Text>
                      </label>
                      {lookalikeLevel ? (
                        <LookalikeLevelPicker
                          {...lookalikePickerText}
                          value={lookalikeLevel}
                          onChange={setLookalikeLevel}
                        />
                      ) : (
                        <Text as="p" size="xs" className="text-theme-text-secondary">
                          The photo is used to read traits.
                        </Text>
                      )}
                      <button
                        type="button"
                        className="self-start text-xs text-theme-text-secondary underline"
                        onClick={clearPhoto}
                      >
                        Remove photo
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {hairStep && <HairstylePicker assetBase={import.meta.env.BASE_URL}
        sex={(spec as FaceSpec).sex} value={(spec as FaceSpec).hairStyle} onChange={(style) => set('hairStyle', style)}
        details={(spec as FaceSpec).hairStyleDetails} onDetailsChange={(details) => set('hairStyleDetails', details)} />}
      {group && (
        <FaceSpecGroupCard
          group={hairStep ? { ...group, features: group.features.filter((feature) => feature.key !== 'hairStyle') } : group}
          spec={spec}
          set={set}
          extra={group.id === demoGroupId ? demoExtra : undefined}
        />
      )}

      {stepId === 'head-3d' && resolvedHeadSpec && (
        <HeadBuilder assetBase={import.meta.env.BASE_URL} spec={resolvedHeadSpec}
          onChange={(settings) => set('head3d', settings)}
          onApprove={(render) => {
            head.approve(render);
            goNext();
          }}
        />
      )}

      {stepId === 'art-style' && (
        <section className="flex h-[min(65dvh,44rem)] min-h-[20rem] flex-col overflow-hidden rounded-lg border border-theme-border bg-theme-bg-primary">
          <div className="shrink-0 border-b border-theme-border p-4 sm:p-5">
            <Heading level={3} size="lg">Art Style</Heading>
            <Text as="p" size="sm" className="mt-1 text-theme-text-secondary">
              Choose the visual look for this character's portrait. Selected: {visualStyleGroups.flatMap((group) => group.styles).find((style) => style.id === (params.artStyle ?? 'naturalistic'))?.name ?? 'Naturalistic'}.
            </Text>
          </div>
          <div className="shrink-0 overflow-x-auto border-b border-theme-border p-3" role="group" aria-label="Art style groups">
            <div className="flex w-max gap-2">
              {visualStyleGroups.map((styleGroup) => (
                <button key={styleGroup.id} type="button" aria-pressed={styleGroupId === styleGroup.id}
                  className={`shrink-0 rounded border px-3 py-2 text-sm ${styleGroupId === styleGroup.id ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-theme-border'}`}
                  onClick={() => setStyleGroupId(styleGroup.id)}>{styleGroup.name}</button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5" aria-label="Art style choices">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {visualStyleGroups.find((styleGroup) => styleGroup.id === styleGroupId)?.styles.map((style) => (
                <button key={style.id} type="button" aria-pressed={(params.artStyle ?? 'naturalistic') === style.id}
                  className={`overflow-hidden rounded-lg border-2 text-left ${(params.artStyle ?? 'naturalistic') === style.id ? 'border-blue-600' : 'border-theme-border'}`}
                  onClick={() => store.getState().setParams({ artStyle: style.id })}>
                  <img src={style.sampleImageUrl} alt={`${style.name} sample`} loading="lazy" className="aspect-[4/5] w-full object-cover" />
                  <span className="block p-2"><strong className="block text-sm">{style.name}</strong><span className="block text-xs text-theme-text-secondary">{style.description}</span></span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {stepId === 'generate' && approvedReference && <ApprovedHead render={approvedReference} />}

      {stepId === 'generate' && (
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <Heading level={3} size="lg">
                Generate
              </Heading>
              <Text as="p" size="sm" className="text-theme-text-secondary">
                Choose the shot and press Generate below. Anything you left unset
                is cast coherently from the demographic you picked.
              </Text>
              <Text as="p" size="sm" className="text-theme-text-secondary">
                Art style: {visualStyleGroups.flatMap((group) => group.styles).find((style) => style.id === (params.artStyle ?? 'naturalistic'))?.name ?? 'Naturalistic'}
              </Text>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-3">
                  <ParamSelect
                    label="Shot"
                    value={String(params.shot ?? 'headshot')}
                    options={SHOTS}
                    onChange={(v) => store.getState().setParams({ shot: v as never })}
                  />
                  <ParamSelect
                    label="Expression"
                    value={String(params.expression ?? 'neutral')}
                    options={EXPRESSIONS}
                    onChange={(v) => {
                      store.getState().setParams({ expression: v as never });
                      markOption('expression');
                    }}
                  />
                  <ParamSelect
                    label="Size"
                    value={String(params.size ?? 'portrait')}
                    options={IMAGE_SIZES}
                    onChange={(v) => store.getState().setParams({ size: v as never })}
                  />
                  <ParamSelect
                    label="Count"
                    value={String(count)}
                    options={COUNTS}
                    onChange={(v) =>
                      store.getState().setParams({ count: Number(v) as never })
                    }
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <ParamSelect
                    label="Health"
                    value={health}
                    options={HEALTH_OPTIONS}
                    onChange={setHealth}
                  />
                  <ParamSelect
                    label="Look (1–10)"
                    value={lookValue(params.conformity)}
                    options={LOOK_OPTIONS}
                    onChange={(v) =>
                      store.getState().setParams({
                        conformity: (v === LOOK_NATURAL ? 0 : Number(v) / 10) as never,
                      })
                    }
                  />
                </div>
                <Text as="p" size="sm" className="text-theme-text-secondary">
                  Look favors selected facial traits. Hair length, curl, density, and style stay varied at every Look level.
                </Text>

                <div className="rounded-lg bg-theme-bg-secondary p-3">
                  <Text as="span" size="xs" className="text-theme-text-secondary">
                    Prompt preview
                  </Text>
                  <Text as="p" size="sm" className="mt-1">
                    {prompt}
                  </Text>
                </div>

                {error && (
                  <Text as="p" size="sm" className="text-red-500">
                    {error}
                  </Text>
                )}
              </div>
            </CardContent>
          </Card>

          {jobId && (
            <Card>
              <CardHeader>
                <Heading level={3} size="lg">
                  Results
                </Heading>
              </CardHeader>
              <CardContent>
                {jobActive && (
                  <Text as="p" size="sm" className="text-theme-text-secondary">
                    {job?.status === 'running'
                      ? `Rendering ${count} image${count > 1 ? 's' : ''}…`
                      : 'Queued…'}{' '}
                    This can take a while.
                  </Text>
                )}
                {job && job.images.length > 0 && (
                  <>
                    <Text as="p" size="sm" className="mb-2 text-theme-text-secondary">
                      Tap an image to view it and keep it as a named character.
                    </Text>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {job.images.map((img) => (
                        <ImageTile
                          key={img.id}
                          imageId={img.id}
                          alt="generated portrait"
                          onClick={() =>
                            navigate(`/portrait/${img.id}`, { state: { spec: img.spec ?? spec } })
                          }
                        />
                      ))}
                    </div>
                  </>
                )}
                {job?.status === 'failed' && (
                  <Text as="p" size="sm" className="text-red-500">
                    {job.error ?? 'Generation failed'}
                  </Text>
                )}
              </CardContent>
            </Card>
          )}

          {/* This character's previously generated images. */}
          {id && <GalleryPage characterId={id} title="This character's images" />}
        </div>
      )}

        </div>
      </div>

      {/* Pinned action bar: always at the bottom of the content area, above the
          footer (never overlapping it). The step content scrolls in the pane above. */}
      <div className="flex-none border-t border-theme-border bg-theme-bg-primary shadow-lg">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button variant="ghost" disabled={step === 0} onClick={goBack}>
            Back
          </Button>
          {step === LAST_STEP ? (
            <Button variant="primary" disabled={generating} onClick={onGenerate}>
              {!animal && !approvedReference ? 'Build 3D head first' : genLabel}
            </Button>
          ) : stepId === 'head-3d' ? null : stepId === 'describe' ? (
            // Leaving the describe step runs the AI trait-suggestion first.
            <Button
              variant="primary"
              disabled={describe.isPending || analyze.isPending}
              onClick={onNextFromDescribe}
            >
              {describe.isPending ? 'Reading…' : 'Next'}
            </Button>
          ) : (
            <Button variant="primary" onClick={goNext}>
              {stepId === 'art-style' && step + 1 === LAST_STEP ? 'Continue to Generate' : 'Next'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
