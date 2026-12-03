/**
 * Language-aware navigation: a thin wrapper over the shared
 * `useLocalizedNavigate` from `@sudobility/components`, pre-wired with this app's
 * supported-language check, default language and storage key. (Moved here from
 * `characterbuilder_ui`, which is now presentational-only.)
 *
 * For navigating the SHARED product routes, prefer the `Navigator` contract
 * (`useNavigator().go(...)` from `./navigation`); this hook remains for the
 * app's own marketing/content pages and raw-path navigation.
 */
import { useLocalizedNavigate as useSharedLocalizedNavigate } from '@sudobility/components';
import {
  isLanguageSupported,
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  type SupportedLanguage,
} from '../config/languages';

export function useLocalizedNavigate() {
  const result = useSharedLocalizedNavigate({
    isLanguageSupported,
    defaultLanguage: DEFAULT_LANGUAGE,
    storageKey: LANGUAGE_STORAGE_KEY,
  });
  return {
    navigate: result.navigate,
    switchLanguage: result.switchLanguage as (
      newLanguage: SupportedLanguage,
      currentPath?: string
    ) => void,
    currentLanguage: result.currentLanguage as SupportedLanguage,
  };
}
