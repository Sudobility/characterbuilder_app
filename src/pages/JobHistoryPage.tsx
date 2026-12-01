import { useMemo } from 'react';
import { useLocalizedNavigate } from '@sudobility/characterbuilder_ui';
import { LocalizedLink } from '@sudobility/characterbuilder_ui';
import { useCharacters, useGenerations } from '@sudobility/characterbuilder_client';
import type { CharacterSpec, Generation } from '@sudobility/characterbuilder_types';
import { ImageTile } from '@sudobility/characterbuilder_ui';
import { LazyFlatList } from '@sudobility/components';
import { Badge, Button, Card, CardContent, Heading, Spinner, Text } from '../ui';

type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

const STATUS: Record<string, { variant: BadgeVariant; label: string }> = {
  pending: { variant: 'info', label: 'Queued' },
  running: { variant: 'primary', label: 'Rendering' },
  succeeded: { variant: 'success', label: 'Succeeded' },
  failed: { variant: 'danger', label: 'Failed' },
};

const KIND_LABEL: Record<string, string> = {
  face: 'Portrait',
  'head-sheet': 'Head sheet',
  'body-sheet': 'Body sheet',
  'clothed-sheet': 'Clothed sheet',
};

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const s = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString();
}

/**
 * The generation job history: every generation (portrait or sheet stage) with its
 * live status, kind, time, credits, result thumbnails and — when failed — the
 * error. Polls while any job is still running. The one place to see whether a
 * generation actually succeeded.
 */
export function JobHistoryPage() {
  const { data, isLoading } = useGenerations({ limit: 50 });
  const { data: chars } = useCharacters();
  const { navigate } = useLocalizedNavigate();
  const nameById = useMemo(() => {
    const m = new Map<string, string>();
    chars?.data?.forEach((c) => {
      if (c.name) m.set(c.id, c.name);
    });
    return m;
  }, [chars]);
  const openImage = (imageId: string, spec: CharacterSpec | undefined) =>
    navigate(`/portrait/${imageId}`, { state: { spec } });

  const items = data?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <Heading level={1} size="2xl">
          Job history
        </Heading>
        <Button variant="primary" onClick={() => navigate('/new')}>
          New character
        </Button>
      </div>

      {isLoading ? (
        <Spinner size="large" />
      ) : items.length === 0 ? (
        <Text as="p" className="text-theme-text-secondary">
          No generations yet. Press “New character” to design and generate one.
        </Text>
      ) : (
        <LazyFlatList
          items={items}
          keyExtractor={(g) => g.id}
          className="flex flex-col gap-3"
          estimatedItemHeight={120}
          renderPlaceholder={() => (
            <div className="h-28 animate-pulse rounded-lg border border-theme-border bg-theme-bg-secondary" />
          )}
          renderItem={(g) => (
            <JobRow
              g={g}
              characterName={g.characterId ? (nameById.get(g.characterId) ?? null) : null}
              onImage={openImage}
            />
          )}
        />
      )}
    </div>
  );
}

function JobRow({
  g,
  characterName,
  onImage,
}: {
  g: Generation;
  characterName: string | null;
  onImage: (imageId: string, spec: CharacterSpec | undefined) => void;
}) {
  const status = STATUS[g.status] ?? STATUS.pending!;
  const active = g.status === 'pending' || g.status === 'running';
  const kind = KIND_LABEL[g.kind ?? 'face'] ?? 'Portrait';

  return (
    <Card>
      <CardContent>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge variant={status.variant} dot={active}>
              {status.label}
            </Badge>
            <Text as="span" className="font-medium">
              {kind}
            </Text>
            {g.characterId && (
              <LocalizedLink
                to={`/characters/${g.characterId}`}
                className="text-sm text-theme-accent hover:underline"
              >
                {characterName ?? 'character'}
              </LocalizedLink>
            )}
            <span className="flex-1" />
            {g.creditsSpent > 0 && (
              <Text as="span" size="sm" className="text-theme-text-secondary">
                {g.creditsSpent} credit{g.creditsSpent > 1 ? 's' : ''}
              </Text>
            )}
            <Text as="span" size="sm" className="text-theme-text-secondary">
              {timeAgo(g.createdAt)}
            </Text>
          </div>

          {active && (
            <div className="flex items-center gap-2">
              <Spinner size="small" />
              <Text as="span" size="sm" className="text-theme-text-secondary">
                {g.status === 'running' ? 'Rendering…' : 'Queued…'} this can take a while.
              </Text>
            </div>
          )}

          {g.status === 'failed' && (
            <Text as="p" size="sm" className="text-red-500">
              {g.error ?? 'Generation failed.'}
            </Text>
          )}

          {g.images.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
              {g.images.map((img) => (
                <ImageTile
                  key={img.id}
                  imageId={img.id}
                  alt={img.role ?? kind}
                  label={img.role ?? undefined}
                  onClick={() => onImage(img.id, img.spec)}
                />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
