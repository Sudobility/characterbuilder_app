/**
 * App-owned routing/navigation helpers (moved out of the now-presentational
 * `characterbuilder_ui`). Marketing/content pages use the localized react-router
 * helpers here; shared product UI uses the `Navigator` contract via
 * `WebNavigatorProvider`.
 */
export { useLocalizedNavigate } from './useLocalizedNavigate';
export { LocalizedLink } from './LocalizedLink';
export { LinkWrapper } from './LinkWrapper';
export { LocalizedNavigate } from './LocalizedNavigate';
export { useBreadcrumbs } from './useBreadcrumbs';
export { BreadcrumbBuilder } from './BreadcrumbBuilder';
export { WebNavigatorProvider } from './navigation';
export { useNavigator } from './navigator';
