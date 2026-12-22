import { useGeneration } from '@sudobility/characterbuilder_client';
import { WizardLayout } from '@sudobility/characterbuilder_ui';
import { ConnectedImageTile } from '../components/ConnectedImageTile';
import { useLocalizedNavigate } from '../routing';
import { Button, Heading, Text } from '../ui';

export function GenerationResultsPage({ id, onBack }: { id: string; onBack(): void }) {
  const { navigate } = useLocalizedNavigate();
  const { data: job, isError, refetch } = useGeneration(id);

  return (
    <WizardLayout wide step={id}
      header={<Heading level={1} size="2xl">Results</Heading>}
      actions={<>
        <Button variant="ghost" onClick={onBack}>Back to editor</Button>
        {job?.status === 'succeeded' &&
          <Button variant="secondary" onClick={() => navigate('/dashboard/gallery')}>View in gallery</Button>}
      </>}>
      {job?.status === 'failed'
        ? <p role="alert" className="text-sm text-red-500">{job.error ?? 'Generation failed'}</p>
        : isError
          ? <div role="alert">
              <Text as="p">Could not load generation results.</Text>
              <Button variant="secondary" onClick={() => void refetch()}>Retry</Button>
            </div>
          : !job || job.status === 'running' || job.status === 'pending'
            ? <p role="status" className="text-sm">{job?.status === 'running' ? 'Rendering…' : 'Queued…'}</p>
            : null}
      {job?.images.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {job.images.map((image) => (
            <ConnectedImageTile key={image.id} imageId={image.id} alt="Generated portrait"
              onClick={() => navigate(`/portrait/${image.id}`, { state: { spec: image.spec } })} />
          ))}
        </div>
      ) : job?.status === 'succeeded' && <Text as="p">No images were returned.</Text>}
    </WizardLayout>
  );
}
