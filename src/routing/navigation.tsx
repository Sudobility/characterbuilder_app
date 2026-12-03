/**
 * The concrete `Navigator` for the web app: implements
 * `@sudobility/characterbuilder_lib`'s shared routing contract over react-router
 * and the current `/:lang` prefix, and mounts `characterbuilder_ui`'s
 * `NavigatorProvider` so shared components can `useNavigator().go('portrait', {
 * imageId })` without importing react-router. (Mirrors
 * `sudojo_app/src/app/navigation.tsx`.)
 *
 * Only the SHARED product routes flow through this contract; the app's own
 * marketing/content pages navigate via react-router / `useLocalizedNavigate`.
 */
import { type ReactNode, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { NavigatorProvider } from '@sudobility/characterbuilder_ui';
import {
  characterBuilderRoutes,
  type CharacterBuilderNavigator,
} from '@sudobility/characterbuilder_lib';

/** `/<lang><path>`, dropping a lone trailing slash (so `home` → `/en`). */
function withLang(lang: string, path: string): string {
  const full = `/${lang}${path}`;
  return full.length > 1 ? full.replace(/\/$/, '') : full;
}

export function WebNavigatorProvider({
  lang,
  children,
}: {
  lang: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const nav = useMemo<CharacterBuilderNavigator>(
    () => ({
      go: (name, params) =>
        navigate(withLang(lang, characterBuilderRoutes.build(name, params))),
      replace: (name, params) =>
        navigate(withLang(lang, characterBuilderRoutes.build(name, params)), {
          replace: true,
        }),
      back: () => navigate(-1),
      current: () => {
        // Strip the leading `/:lang` segment before matching the shared registry.
        const path = location.pathname.replace(/^\/[^/]+/, '') || '/';
        return characterBuilderRoutes.parse(path);
      },
    }),
    [navigate, lang, location.pathname]
  );

  return <NavigatorProvider value={nav}>{children}</NavigatorProvider>;
}
