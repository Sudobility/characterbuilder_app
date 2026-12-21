import { lazy, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLocalizedNavigate } from '../routing';
import {
  isInsufficientCredits,
  useAnalyze,
  useDescribe,
  useGenerate,
  useGeneration,
} from '@sudobility/characterbuilder_client';
import {
  ANIMAL_SIZES,
  SEXES,
  type FormaHead,
  type HairStyle,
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
  type GenerationParams,
} from '@sudobility/characterbuilder_types';
import {
  createDraftStore,
  DraftStoreProvider,
  featureGroupsFor,
  IMPLEMENTED_ANIMAL_SPECIES,
  type DraftStore,
} from '@sudobility/characterbuilder_lib';
import { usePaywall } from '../features/credits/PaywallDialog';
import { AncestryPicker, LookalikeLevelPicker } from '@sudobility/characterbuilder_ui';
import { pathForAncestry, pathLabel } from '@sudobility/characterbuilder_lib';
import { ConnectedImageTile as ImageTile } from '../components/ConnectedImageTile';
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

const AdvancedEditor = lazy(() =>
  import('./EditorPage').then((module) => ({ default: module.EditorPage }))
);

// The simplified flow hides the 100+ traits. The user writes a prompt, we read
// the traits it implies (describe), ask a handful of essentials, and cast the
// rest. "Look" 1..10 → conformity (the fraction of unset traits drawn from
// good-looking odds); "Any" = natural. Default Look 7.
const LOOK_ANY = 'Any';
const LOOK_OPTIONS = [LOOK_ANY, ...Array.from({ length: 10 }, (_, i) => String(i + 1))];
const SEX_ANY = 'Any';
const SEX_OPTIONS = [SEX_ANY, ...SEXES];
const COUNTS = Array.from({ length: 10 }, (_, i) => String(i + 1));
const ANY = 'Any';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Kind picker: Human plus every animal species that has a full implementation,
// ending with the open-ended "Other animal".
const KIND_OPTIONS: { value: CharacterKind; label: string }[] = [
  { value: 'human', label: 'Human' },
  ...IMPLEMENTED_ANIMAL_SPECIES.map((s) => ({
    value: s,
    label: s === 'other' ? 'Other animal' : cap(s),
  })),
];
const SIZE_OPTIONS = [ANY, ...ANIMAL_SIZES];
const ART_STYLES = visualStyleGroups.flatMap((g) => g.styles);

// Representative age (years) per age band, so an "in his 60s" description that
// describe reads as `ageBand: 'sixties'` pre-fills the Age field with 65.
const AGE_BAND_MID: Record<string, number> = {
  child: 8,
  teen: 16,
  twenties: 25,
  thirties: 35,
  forties: 45,
  fifties: 55,
  sixties: 65,
  'seventies-plus': 75,
};

function Field(props: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label>{props.label}</Label>
      <Select value={props.value} onValueChange={props.onChange}>
        <SelectTrigger className="w-full">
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

export function SimpleGeneratePage() {
  const { navigate } = useLocalizedNavigate();
  const [searchParams] = useSearchParams();
  const allowAdvanced = searchParams.get('allow_advanced') === 'true';
  const [advancedDraft, setAdvancedDraft] = useState<DraftStore | null>(null);

  const [step, setStep] = useState<'prompt' | 'essentials' | 'head' | 'style'>('prompt');
  const [headSettings, setHeadSettings] = useState<FormaHead>();
  const [hairStyle, setHairStyle] = useState<HairStyle>();
  const [prompt, setPrompt] = useState('');
  // Human or an animal species. Drives describe/analyze/generate + which
  // essentials show (humans get sex/ancestry/look; animals get breed/size).
  const [kind, setKind] = useState<CharacterKind>('human');
  const animal = isAnimalKind(kind);
  const isOther = isOtherAnimalKind(kind);
  const [photoSpec, setPhotoSpec] = useState<Record<string, unknown>>({});
  const [describedSpec, setDescribedSpec] = useState<Record<string, unknown>>({});
  const [editedEssentials, setEditedEssentials] = useState<ReadonlySet<string>>(() => new Set());
  const specifiedAttributes = new Set([...Object.keys(describedSpec), ...editedEssentials]);
  const markEssential = (key: string) =>
    setEditedEssentials((keys) => new Set([...keys, key]));
  // The uploaded headshot guides resemblance when lookalike is on.
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [lookalikeLevel, setLookalikeLevel] = useState<LookalikeLevel | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Essentials.
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<string>(SEX_ANY);
  const [ancestryPath, setAncestryPath] = useState<string[]>([]);
  // Animal essentials.
  const [breed, setBreed] = useState<string>(ANY);
  const [size, setSize] = useState<string>(ANY);
  // Open-ended "Other animal": the user types the animal name (the description is
  // the main prompt above).
  const [animalName, setAnimalName] = useState('');
  const [look, setLook] = useState('7');
  const [artStyle, setArtStyle] = useState<GenerationParams['artStyle']>('naturalistic');
  const [styleGroupId, setStyleGroupId] = useState(
    () =>
      visualStyleGroups.find((g) => g.styles.some((s) => s.id === 'naturalistic'))?.id ??
      visualStyleGroups[0]!.id
  );
  const [count, setCount] = useState('1');

  const [jobId, setJobId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const openPaywall = usePaywall();

  const describe = useDescribe();
  const analyze = useAnalyze();
  const generate = useGenerate();
  const { data: job } = useGeneration(jobId ?? undefined);
  const jobActive = !!jobId && job?.status !== 'succeeded' && job?.status !== 'failed';

  const busy = describe.isPending || generate.isPending || jobActive;

  const demographicsFrom = (): Demographics | AnimalDemographics => {
    if (animal) {
      const demo: AnimalDemographics = { species: kind as AnimalSpecies };
      if (breed !== ANY) demo.breed = breed;
      if (size !== ANY) demo.size = size as AnimalDemographics['size'];
      return demo;
    }
    const demographics: Demographics = {};
    const primary = pathLabel(ancestryPath);
    if (primary) demographics.subPopulation = primary;
    return demographics;
  };

  // Reflect read traits (from the prompt or a photo) in the visible essentials, so
  // the user sees and can adjust what was inferred. Only overwrites a control when
  // the read traits actually name it; silence leaves it as the user left it.
  const prefillEssentials = (raw: Record<string, unknown>) => {
    if (!editedEssentials.has('ageYears') && typeof raw.ageYears === 'number')
      setAge(String(raw.ageYears));
    if (animal) {
      if (!editedEssentials.has('size') && typeof raw.size === 'string') setSize(raw.size);
      return;
    }
    const spec = raw as FaceSpec;
    if (!editedEssentials.has('sex') && spec.sex) setSex(spec.sex);
    if (!editedEssentials.has('ageYears') && typeof spec.ageYears !== 'number' && spec.ageBand && AGE_BAND_MID[spec.ageBand])
      setAge(String(AGE_BAND_MID[spec.ageBand]));
    const ethPath = pathForAncestry(spec.ancestry, spec.ancestryNote);
    if (!editedEssentials.has('subPopulation') && ethPath.length > 0) setAncestryPath(ethPath);
  };

  // Read the traits visible in an uploaded headshot (vision), keep the photo for an
  // optional lookalike, and prefill the essentials. Keeping the photo even when no
  // traits are read lets the user still generate a lookalike from it.
  const onPhoto = async (file: File | undefined) => {
    if (!file || analyze.isPending) return;
    setPhotoError(null);
    try {
      const image = await fileToDownscaledDataUrl(file);
      setPhotoDataUrl(image);
      setPhotoSpec({});
      const { spec: read } = await analyze.mutateAsync({ image, kind });
      setPhotoSpec(read);
      if (Object.keys(read).length === 0) {
        setPhotoError('No traits could be read from that photo, but you can still create a lookalike.');
        return;
      }
      prefillEssentials({ ...read, ...describedSpec });
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not read the photo');
    }
  };

  const clearPhoto = () => {
    setPhotoDataUrl(null);
    setPhotoSpec({});
    setLookalikeLevel(null);
    setPhotoError(null);
  };

  // Leaving screen 1: read the traits the prompt implies (spinner on Continue),
  // then show the essentials. A failure is non-fatal — the raw prompt still drives
  // the image (it rides along in `description`) and the caster fills every unset
  // trait, so we advance either way.
  const onContinue = async () => {
    const text = prompt.trim();
    // Advance when there's a prompt and/or an uploaded photo to work from.
    if ((!text && !photoDataUrl) || describe.isPending) return;
    let spec: Record<string, unknown> = {};
    if (text) {
      try {
        const res = await describe.mutateAsync({ description: text, kind });
        spec = res.spec as Record<string, unknown>;
      } catch {
        spec = {};
      }
    }
    setDescribedSpec(spec);
    prefillEssentials({ ...photoSpec, ...spec });

    setStep('essentials');
  };

  const generationDraft = () => {
    // Start from the traits read on Continue; the essentials the user set
    // explicitly win over anything describe inferred.
    const spec: Record<string, unknown> = { ...photoSpec, ...describedSpec };
    const ageYears = Number(age);
    const ageSet =
      age.trim() && Number.isFinite(ageYears) && ageYears >= 1 && ageYears <= 120;
    if (ageSet) spec.ageYears = Math.round(ageYears);
    else if (editedEssentials.has('ageYears')) delete spec.ageYears;
    if (editedEssentials.has('ageYears')) delete spec.ageBand;
    if (animal) {
      if (size !== ANY) spec.size = size;
      else if (editedEssentials.has('size')) delete spec.size;
      if (isOther && animalName.trim()) spec.animalName = animalName.trim();
      else if (isOther && editedEssentials.has('animalName')) delete spec.animalName;
    } else {
      if (sex !== SEX_ANY) spec.sex = sex;
      else if (editedEssentials.has('sex')) delete spec.sex;
      if (editedEssentials.has('hairStyle')) {
        delete spec.hairStyleDetails;
        if (hairStyle) spec.hairStyle = hairStyle;
        else delete spec.hairStyle;
      }
      if (headSettings) spec.head3d = headSettings;
    }

    const params: GenerationParams = {
      count: Number(count),
      size: 'portrait',
      shot: 'headshot',
      expression: 'neutral',
      artStyle,
      conformity: look === LOOK_ANY ? 0 : Number(look) / 10,
    };
    return { kind, spec: spec as CharacterSpec, params };
  };

  const draftForHead = animal ? undefined : generationDraft();
  const head = useHeadDraft(draftForHead ? {
    spec: draftForHead.spec as FaceSpec,
    demographics: demographicsFrom() as Demographics,
    conformity: draftForHead.params.conformity,
  } : undefined);
  const { previewSpec: resolvedHeadSpec, approvedReference } = head;

  const onGenerate = () => {
    if (!animal && !approvedReference) {
      setStep('head');
      return;
    }
    setError(null);
    setJobId(null);
    const demographics = demographicsFrom();
    const draft = generationDraft();
    const text = prompt.trim();
    const level = photoDataUrl ? lookalikeLevel : null;
    const cues = level ? lookalikeCues(animal, photoSpec) : [];
    const description = level && !approvedReference
      ? lookalikePrompt(level, animal, text, lookalikeAttributeEdits(
          featureGroupsFor(kind), { ...draft.spec, ...demographics }, specifiedAttributes
        ), cues, photoSpec.sex)
      : text;
    generate.mutate(
      {
        ...draft,
        spec: resolvedHeadSpec ?? draft.spec,
        params: { ...draft.params, ...(level ? { lookalikeLevel: level } : {}) },
        approvedHead: approvedReference,
        ...(level && photoDataUrl ? { referenceImage: photoDataUrl } : {}),
        description,
        ...(Object.keys(demographics).length > 0 ? { demographics } : {}),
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

  if (allowAdvanced && advancedDraft) {
    return (
      <DraftStoreProvider store={advancedDraft}>
        <AdvancedEditor
          guidedSetup={{
            description: prompt,
            ancestryPath,
            breed,
            size,
            photoDataUrl,
            photoTraits: photoSpec,
            lookalikeLevel,
            specifiedAttributes,
          }}
        />
      </DraftStoreProvider>
    );
  }

  const n = Number(count);
  const genLabel = generate.isPending
    ? 'Enqueuing…'
    : jobActive
        ? job?.status === 'running'
          ? 'Rendering…'
          : 'Queued…'
        : `Generate (${n} credit${n > 1 ? 's' : ''})`;

  return (
    <div className={`mx-auto flex w-full flex-col gap-6 pb-16 ${step === 'head' ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <div className="flex flex-col gap-1">
        <Heading level={1} size="2xl">
          Create a character
        </Heading>
        <Text as="p" size="sm" className="text-theme-text-secondary">
          Describe who you want to create. For a human character, you can review the 3D head before generating a portrait.
        </Text>
      </div>

      {step === 'prompt' && (
        <Card>
          <CardHeader>
            <Heading level={2} size="lg">
              Describe your character
            </Heading>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <Label>Character type</Label>
                <Select
                  value={kind}
                  onValueChange={(v) => {
                    setKind(v as CharacterKind);
                    setPhotoSpec({});
                    setDescribedSpec({});
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KIND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <TextArea
                value={prompt}
                onChange={setPrompt}
                rows={5}
                placeholder={
                  animal
                    ? 'e.g. A fluffy tricolor corgi puppy with large erect ears, a short coat and a happy, alert expression, sitting on grass.'
                    : 'e.g. A weathered fisherman in his 60s with deep-set grey eyes, a broad crooked nose, a thick salt-and-pepper beard and sun-creased olive skin, looking out to sea.'
                }
              />

              <div className="flex flex-wrap items-center gap-3 border-t border-theme-border pt-3">
                <Text as="span" size="sm" className="text-theme-text-secondary">
                  …or read the traits from a headshot:
                </Text>
                <label className="inline-flex cursor-pointer items-center rounded-md bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground hover:bg-secondary/80">
                  {analyze.isPending ? 'Analyzing…' : 'Upload Photo'}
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
                <div className="flex items-start gap-3 rounded-md border border-theme-border bg-theme-bg-secondary p-3">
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
              )}

              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={(!prompt.trim() && !photoDataUrl) || describe.isPending || analyze.isPending}
                  onClick={onContinue}
                >
                  {describe.isPending ? 'Reading prompt…' : 'Continue'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'essentials' && (
        <Card>
          <CardHeader>
            <Heading level={2} size="lg">
              A few essentials
            </Heading>
            <Text as="p" size="sm" className="text-theme-text-secondary">
              Only what matters most — the rest of the face is generated to match
              your description.
            </Text>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="age">Age (years)</Label>
                  <Input
                    id="age"
                    className="h-9"
                    type="number"
                    min={1}
                    max={120}
                    value={age}
                    placeholder="Any"
                    onChange={(e) => {
                      setAge(e.target.value);
                      markEssential('ageYears');
                    }}
                  />
                </div>
                {!animal && (
                  <Field label="Sex" value={sex} options={SEX_OPTIONS} onChange={(value) => {
                    setSex(value);
                    markEssential('sex');
                  }} />
                )}
                {animal && isOther && (
                  <div className="flex flex-col gap-1 sm:col-span-2">
                    <Label htmlFor="animal-name">Animal</Label>
                    <Input
                      id="animal-name"
                      className="h-9"
                      value={animalName}
                      placeholder="e.g. axolotl, red panda, octopus"
                      onChange={(e) => {
                        setAnimalName(e.target.value);
                        markEssential('animalName');
                      }}
                    />
                    <Text as="p" size="xs" className="text-theme-text-secondary">
                      Name the animal; describe how it looks in the prompt above.
                    </Text>
                  </div>
                )}
                {animal && !isOther && (
                  <>
                    <Field
                      label="Breed"
                      value={breed}
                      options={[ANY, ...animalBreeds(kind as AnimalSpecies).map((b) => b.key)]}
                      onChange={(value) => {
                        setBreed(value);
                        markEssential('breed');
                      }}
                    />
                  </>
                )}
                {animal && (
                  <Field label="Size" value={size} options={SIZE_OPTIONS} onChange={(value) => {
                    setSize(value);
                    markEssential('size');
                  }} />
                )}
                {!animal && (
                  <Field label="Look (1–10)" value={look} options={LOOK_OPTIONS} onChange={setLook} />
                )}
                <Field label="Number of images" value={count} options={COUNTS} onChange={setCount} />
                {!animal && (
                  <div className="sm:col-span-2">
                    <AncestryPicker label="Ethnicity" path={ancestryPath} onChange={(path) => {
                      setAncestryPath(path);
                      markEssential('subPopulation');
                    }} anyLabel="Any demographic" searchPlaceholder="Search country or region…" emptyMessage="No match" />
                    <Text as="p" size="xs" className="mt-1 text-theme-text-secondary">
                      Optional. Pick a broad region and we'll draw a sub-population, or
                      leave it to match your description.
                    </Text>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setStep('prompt')}>
                  Back
                </Button>
                <Button variant="primary" onClick={() => setStep(animal || allowAdvanced ? 'style' : 'head')}>
                  {animal || allowAdvanced ? 'Next: art style' : 'Next: hairstyle and 3D head'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'head' && resolvedHeadSpec && (
        <>
          <HairstylePicker assetBase={import.meta.env.BASE_URL} value={(draftForHead?.spec as FaceSpec | undefined)?.hairStyle}
            onChange={(style) => {
              setHairStyle(style);
              markEssential('hairStyle');
              setHeadSettings((settings) => settings && { ...settings, groom: undefined });
            }} />
          <HeadBuilder assetBase={import.meta.env.BASE_URL} spec={resolvedHeadSpec} onChange={setHeadSettings}
            onApprove={(render) => {
              head.approve(render);
              setStep('style');
            }} />
          <Button variant="ghost" onClick={() => setStep('essentials')}>Back to essentials</Button>
        </>
      )}

      {step === 'style' && (
        <>
          {approvedReference && <ApprovedHead render={approvedReference} />}
          <section className="flex flex-col gap-4 rounded-lg border border-theme-border bg-theme-bg-primary p-4 sm:p-5">
            <div>
              <Heading level={2} size="lg">
                Art style
              </Heading>
              <Text as="p" size="sm" className="mt-1 text-theme-text-secondary">
                Choose the visual look. Selected:{' '}
                {ART_STYLES.find((s) => s.id === artStyle)?.name ?? 'Naturalistic'}.
              </Text>
            </div>
            <div className="overflow-x-auto" role="group" aria-label="Art style groups">
              <div className="flex w-max gap-2">
                {visualStyleGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={styleGroupId === g.id}
                    className={`shrink-0 rounded border px-3 py-2 text-sm ${styleGroupId === g.id ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-theme-border'}`}
                    onClick={() => setStyleGroupId(g.id)}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {visualStyleGroups
                .find((g) => g.id === styleGroupId)
                ?.styles.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    aria-pressed={artStyle === style.id}
                    className={`overflow-hidden rounded-lg border-2 text-left ${artStyle === style.id ? 'border-blue-600' : 'border-theme-border'}`}
                    onClick={() => setArtStyle(style.id)}
                  >
                    <img
                      src={style.sampleImageUrl}
                      alt={`${style.name} sample`}
                      loading="lazy"
                      className="aspect-[4/5] w-full object-cover"
                    />
                    <span className="block p-2">
                      <strong className="block text-sm">{style.name}</strong>
                      <span className="block text-xs text-theme-text-secondary">
                        {style.description}
                      </span>
                    </span>
                  </button>
                ))}
            </div>
          </section>

          {error && (
            <Text as="p" size="sm" className="text-red-500">
              {error}
            </Text>
          )}

          <div className="flex items-center justify-between">
            <Button variant="ghost" disabled={busy} onClick={() => setStep(animal || allowAdvanced ? 'essentials' : 'head')}>
              Back
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={allowAdvanced
                ? () => setAdvancedDraft(createDraftStore(generationDraft()))
                : onGenerate}
            >
              {allowAdvanced ? 'Next' : !animal && !approvedReference ? 'Build 3D head first' : genLabel}
            </Button>
          </div>

          {jobId && (
            <Card>
              <CardHeader>
                <Heading level={2} size="lg">
                  Results
                </Heading>
              </CardHeader>
              <CardContent>
                {jobActive && (
                  <Text as="p" size="sm" className="text-theme-text-secondary">
                    {job?.status === 'running'
                      ? `Rendering ${n} image${n > 1 ? 's' : ''}…`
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
                            navigate(`/portrait/${img.id}`, {
                              state: { spec: img.spec ?? generationDraft().spec },
                            })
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
                {job?.status === 'succeeded' && (
                  <div className="mt-3">
                    <Button variant="secondary" onClick={() => navigate('/dashboard/gallery')}>
                      View in gallery
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
