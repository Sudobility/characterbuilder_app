import { type ReactNode } from 'react';
import { LocalizedLink } from './LocalizedLink';

/**
 * Bridges `building_blocks`' `href`-based link contract (topbar, footer,
 * breadcrumbs) to a language-aware router link. (Moved here from
 * `characterbuilder_ui`.)
 */
export function LinkWrapper({
  href,
  className,
  children,
  onClick,
}: {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: (e: React.MouseEvent) => void;
}) {
  return (
    <LocalizedLink to={href} className={className} onClick={onClick}>
      {children}
    </LocalizedLink>
  );
}
