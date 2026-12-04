import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLocalizedNavigate } from '../routing';
import { MasterListItem } from '@sudobility/components';
import { MasterDetailPage } from '@sudobility/building_blocks';
import {
  DASHBOARD_SECTIONS,
  type DashboardSectionId,
} from '@sudobility/characterbuilder_lib';
import { Button, Card, CardContent, Heading, Text } from '../ui';
import { useAuth } from '../auth/AuthContext';
import { SHOW_ENTITIES } from '../config';
import { CreditsPage } from '../features/credits/CreditsPage';
import { CreditBadge } from '../features/credits/CreditBadge';
import {
  ApiKeysSection,
  WorkspacesSection,
} from '../features/entities/EntitiesDashboard';
import { GalleryPage } from './GalleryPage';
import { CharactersPage } from './CharactersPage';
import { JobHistoryPage } from './JobHistoryPage';

/**
 * The signed-in hub at `/dashboard/:section` — a master/detail page whose
 * sections are real sub-routes (deep-linkable, breadcrumbed). Gallery and job
 * history live here, alongside account and credits. The character editor
 * (`/characters/:id`, `/new`) and sheet studio remain full pages, reached from
 * the Gallery/History "New character" action and the job → character links.
 */
// The core sections, their order and labels come from the shared
// `DASHBOARD_SECTIONS` (characterbuilder_lib) so this web list and the native
// bottom-tab bar never drift. We only add web-specific descriptions here, plus
// the web-only Workspaces / API-keys sections that native has no equivalent for.
// `newCharacter` (`/new`) is intentionally NOT a section — creating is an action
// (the "New character" button), reached from Characters / Gallery / History.
const CORE_DESCRIPTIONS: Record<DashboardSectionId, string> = {
  characters: "Faces you've named",
  gallery: 'Every image you have generated',
  history: 'Generation jobs and their status',
  credits: 'Balance and top-ups',
  account: 'Your profile and sign-out',
};

const EXTRA_SECTIONS = [
  { id: 'workspaces', label: 'Workspaces', description: 'Organizations you belong to', workspaceOnly: true },
  { id: 'api-keys', label: 'API keys', description: 'Programmatic access' },
] as const;

type SectionId = DashboardSectionId | (typeof EXTRA_SECTIONS)[number]['id'];

const ALL_SECTIONS: ReadonlyArray<{
  id: SectionId;
  label: string;
  description: string;
  workspaceOnly?: boolean;
}> = [
  ...DASHBOARD_SECTIONS.map((s) => ({
    id: s.id,
    label: s.defaultTitle,
    description: CORE_DESCRIPTIONS[s.id],
  })),
  ...EXTRA_SECTIONS,
];

// Workspace/org sections are gated behind SHOW_ENTITIES; everything else (incl.
// API keys, which default to the personal entity) is always shown.
const SECTIONS = ALL_SECTIONS.filter(
  (s) => SHOW_ENTITIES || !('workspaceOnly' in s && s.workspaceOnly)
);

function isSection(v: string | undefined): v is SectionId {
  return ALL_SECTIONS.some((s) => s.id === v);
}

export function UserDashboardPage() {
  const { section: raw } = useParams();
  const { navigate } = useLocalizedNavigate();
  const section: SectionId = isSection(raw) ? raw : 'characters';

  // On desktop both panels show; on mobile a selection switches to the detail.
  const [mobileView, setMobileView] = useState<'navigation' | 'content'>('navigation');
  // Deep-linking straight to a section should show the detail on mobile too.
  useEffect(() => {
    if (raw) setMobileView('content');
  }, [raw]);

  const open = (id: SectionId) => {
    navigate(`/dashboard/${id}`);
    setMobileView('content');
  };

  return (
    <MasterDetailPage
      masterTitle="Dashboard"
      masterContent={
        <nav className="flex flex-col gap-1 p-2">
          <div className="px-2 pb-2">
            <CreditBadge />
          </div>
          {SECTIONS.map((s) => (
            <MasterListItem
              key={s.id}
              isSelected={s.id === section}
              onClick={() => open(s.id)}
              label={s.label}
              description={s.description}
            />
          ))}
        </nav>
      }
      detailContent={<SectionDetail section={section} />}
      mobileView={mobileView}
      onBackToNavigation={() => setMobileView('navigation')}
      contentKey={section}
    />
  );
}

function SectionDetail({ section }: { section: SectionId }) {
  switch (section) {
    case 'characters':
      return <CharactersPage />;
    case 'history':
      return <JobHistoryPage />;
    case 'credits':
      return <CreditsPage />;
    case 'workspaces':
      return <WorkspacesSection />;
    case 'api-keys':
      return <ApiKeysSection />;
    case 'account':
      return <AccountSection />;
    case 'gallery':
    default:
      return <GalleryPage />;
  }
}

function AccountSection() {
  const { user, signOut } = useAuth();
  return (
    <div className="flex flex-col gap-4">
      <Heading level={1} size="2xl">
        Account
      </Heading>
      <Card>
        <CardContent>
          <div className="flex flex-col gap-3">
            <div>
              <Text as="span" size="sm" className="text-theme-text-secondary">
                Signed in as
              </Text>
              <Text as="p" className="font-medium">
                {user?.displayName ?? user?.email ?? 'Account'}
              </Text>
              {user?.email && user?.displayName && (
                <Text as="p" size="sm" className="text-theme-text-secondary">
                  {user.email}
                </Text>
              )}
            </div>
            <div>
              <Button variant="secondary" onClick={() => void signOut()}>
                Sign out
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
