/**
 * The app's `Navigator` context: go to a shared product route by name —
 * `useNavigator().go('portrait', { imageId })` — typed over
 * `characterbuilder_lib`'s `CharacterBuilderRoutes`. `WebNavigatorProvider`
 * (`./navigation`) supplies the react-router implementation. (Moved here from
 * `characterbuilder_ui`, whose components navigate nowhere.)
 */
import { createNavigatorContext } from '@sudobility/routing/react';
import type { CharacterBuilderRoutes } from '@sudobility/characterbuilder_lib';

const ctx = createNavigatorContext<CharacterBuilderRoutes>();

export const NavigatorProvider = ctx.NavigatorProvider;
export const useNavigator = ctx.useNavigator;
