/**
 * The one place this app plugs into `@sudobility/characterbuilder_ui`: its
 * i18n mapped onto the library's texts, its icons, links with the language
 * prefix, React Router navigation and the info service's toasts. Mounted
 * once, in the language layout (inside the router and i18n).
 *
 * Only what `public/locales` holds is mapped (`imageTile`, `variation`,
 * `fullBody`); the editor, ancestry, lookalike, hairstyle, 3D-head and wizard
 * texts are not translated in this app yet and use the library's English.
 */
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { getInfoService } from '@sudobility/di_web';
import {
  CharacterbuilderUiProvider,
  type CharacterbuilderIconName,
  type CharacterbuilderTexts,
  type CharacterbuilderTextsOverride,
  type IconComponent,
} from '@sudobility/characterbuilder_ui';
import { DEFAULT_LANGUAGE } from './languages';

/** The selected mark of an image tile and of a hairstyle. */
const CheckIcon: IconComponent = ({ className, 'aria-label': label }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    className={className}
    aria-label={label}
    aria-hidden={label ? undefined : true}
  >
    <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** An image tile's download button. */
const DownloadIcon: IconComponent = ({ className, 'aria-label': label }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-label={label}
    aria-hidden={label ? undefined : true}
  >
    <path d="M12 3v12" />
    <path d="m7 12 5 5 5-5" />
    <path d="M5 21h14" />
  </svg>
);

const ICONS: Partial<Record<CharacterbuilderIconName, IconComponent>> = {
  check: CheckIcon,
  download: DownloadIcon,
};

const VARIATION_FIELDS = [
  'hairLength',
  'hairStyle',
  'hairTexture',
  'hairColor',
  'hairDensity',
  'greying',
  'facialHair',
  'facialHairDensity',
  'skinTone',
  'build',
] as const satisfies readonly (keyof CharacterbuilderTexts['variationFields'])[];

/** An i18next text with its `{{name}}` values left as the library's `{name}`. */
function template(
  t: TFunction,
  key: string,
  names: string[],
  count?: number
): string {
  return t(key, {
    ...(count === undefined ? {} : { count }),
    replace: Object.fromEntries(names.map((n) => [n, `{${n}}`])),
  });
}

/** The button and error texts of a generation panel (`variation`, `fullBody`). */
function generationTexts(t: TFunction, panel: string) {
  return {
    statusEnqueuing: t(`${panel}.status.enqueuing`),
    statusQueued: t(`${panel}.status.queued`),
    statusRendering: t(`${panel}.status.rendering`),
    generateOne: template(t, `${panel}.generate`, ['count'], 1),
    generateOther: template(t, `${panel}.generate`, ['count'], 2),
    insufficient: template(t, `${panel}.error.insufficient`, [
      'required',
      'balance',
    ]),
  };
}

/** The library's texts in the current language. */
function useCharacterbuilderUiTexts(): CharacterbuilderTextsOverride {
  const { t, i18n } = useTranslation();
  return useMemo(
    () => ({
      imageTile: {
        selected: t('imageTile.selected'),
        select: t('imageTile.select'),
        view: t('imageTile.view'),
        download: t('imageTile.download'),
        unavailable: t('imageTile.unavailable'),
      },
      variation: {
        ...generationTexts(t, 'variation'),
        heading: t('variation.heading'),
        blurb: t('variation.blurb'),
        ageLabel: t('variation.ageLabel'),
        keepPlaceholder: t('variation.keepPlaceholder'),
        bigAgeJumpHelp: t('variation.bigAgeJumpHelp'),
        countLabel: t('variation.countLabel'),
        imageNoteLabel: t('variation.imageNoteLabel'),
        imageNotePlaceholder: t('variation.imageNotePlaceholder'),
        imageNoteHelp: t('variation.imageNoteHelp'),
        additionalPromptLabel: t('variation.additionalPromptLabel'),
        additionalPromptPlaceholder: t('variation.additionalPromptPlaceholder'),
        resultsTitle: t('variation.resultsTitle'),
        noteAge: template(t, 'variation.note.age', ['age']),
        noteTrait: template(t, 'variation.note.trait', ['value', 'trait']),
      },
      variationFields: Object.fromEntries(
        VARIATION_FIELDS.map((name) => [name, t(`variation.field.${name}`)])
      ) as CharacterbuilderTexts['variationFields'],
      fullBody: {
        ...generationTexts(t, 'fullBody'),
        headingNew: t('fullBody.heading.new'),
        headingReclothe: t('fullBody.heading.reclothe'),
        blurbNew: t('fullBody.blurb.new'),
        blurbReclothe: t('fullBody.blurb.reclothe'),
        instructionsLabel: t('fullBody.instructionsLabel'),
        instructionsPlaceholder: t('fullBody.instructionsPlaceholder'),
        clothingLabel: t('fullBody.clothingLabel'),
        clothingHelp: template(t, 'fullBody.clothingHelp', ['max']),
        clothingAlt: template(t, 'fullBody.clothingAlt', ['index']),
        removePhoto: t('fullBody.removePhoto'),
        addPhoto: t('fullBody.addPhoto'),
        countLabel: t('fullBody.countLabel'),
        resultsTitle: t('fullBody.resultsTitle'),
      },
    }),
    // `i18n.language` re-maps the texts when the language changes.
    [t, i18n.language]
  );
}

export function CharacterbuilderUiHost({ children }: { children: ReactNode }) {
  const texts = useCharacterbuilderUiTexts();
  const navigate = useNavigate();
  const { lang } = useParams<{ lang: string }>();
  const prefix = `/${lang || DEFAULT_LANGUAGE}`;
  const href = useMemo(() => (path: string) => `${prefix}${path}`, [prefix]);
  return (
    <CharacterbuilderUiProvider
      texts={texts}
      icons={ICONS}
      href={href}
      navigate={(path) => navigate(href(path))}
      notify={(...a) => getInfoService().show(...a)}
    >
      {children}
    </CharacterbuilderUiProvider>
  );
}
