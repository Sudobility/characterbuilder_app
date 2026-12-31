/**
 * The host maps this app's i18n onto every text group of
 * `@sudobility/characterbuilder_ui` that `public/locales` covers. Each
 * locale string is marked here, so a text that still shows the library's
 * English default (a group or key the host forgot) fails.
 *
 * This app has no test runner of its own; run it with the library's:
 *   ../characterbuilder_ui/node_modules/.bin/vitest run --dir tests --globals --environment node
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  DEFAULT_CHARACTERBUILDER_TEXTS,
  useTexts,
  type CharacterbuilderTexts,
} from '@sudobility/characterbuilder_ui';
import en from '../public/locales/en/common.json';
import { CharacterbuilderUiHost } from '../src/config/characterbuilderUi';

declare const describe: (name: string, run: () => void) => void;
declare const it: (name: string, run: () => void | Promise<void>) => void;
declare const expect: (value: unknown) => { toEqual(expected: unknown): void };

const MARK = '§';

/** Every string of a locale tree, marked. */
function marked(node: unknown): unknown {
  if (typeof node === 'string') return MARK + node;
  return Object.fromEntries(
    Object.entries(node as Record<string, unknown>).map(([k, v]) => [k, marked(v)])
  );
}

/** The groups `public/locales/en/common.json` has keys for. */
const LOCALIZED = ['imageTile', 'variation', 'variationFields', 'fullBody'] as const;
/** The groups with no locale keys yet: the library's English is what shows. */
const ENGLISH_ONLY = ['editor', 'ancestry', 'lookalike', 'hairstyle', 'head', 'wizard'] as const;

describe('CharacterbuilderUiHost texts', () => {
  it('maps every key of every localized group, and leaves the rest', async () => {
    await i18n.use(initReactI18next).init({
      lng: 'en',
      defaultNS: 'common',
      ns: ['common'],
      resources: { en: { common: marked(en) as typeof en } },
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
    });

    let texts!: CharacterbuilderTexts;
    function Probe() {
      texts = useTexts();
      return null;
    }
    renderToString(
      <MemoryRouter>
        <CharacterbuilderUiHost>
          <Probe />
        </CharacterbuilderUiHost>
      </MemoryRouter>
    );

    expect(Object.keys(texts).sort()).toEqual([...LOCALIZED, ...ENGLISH_ONLY].sort());
    for (const group of LOCALIZED) {
      const unmapped = Object.entries(texts[group])
        .filter(([, text]) => !text.startsWith(MARK))
        .map(([key]) => `${group}.${key}`);
      expect(unmapped).toEqual([]);
    }
    for (const group of ENGLISH_ONLY) expect(texts[group]).toEqual(DEFAULT_CHARACTERBUILDER_TEXTS[group]);
  });
});
