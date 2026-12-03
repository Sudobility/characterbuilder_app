import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCharacterBuilderClient } from '@sudobility/characterbuilder_client';
import { downloadImage, prepareThumbnail } from '@sudobility/characterbuilder_lib';
import { ImageTile, type ImageTileLabels } from '@sudobility/characterbuilder_ui';

/**
 * Connects the presentational `ImageTile` to data: it fetches the authed image
 * bytes through the client, downscales them (lib's `prepareThumbnail`), wires a
 * themed download, and supplies localized labels. The pages use this in place of
 * the old client-aware `ImageTile`; its props mirror the old component's.
 */
export function ConnectedImageTile(props: {
  imageId: string;
  alt: string;
  label?: string;
  selected?: boolean;
  onSelect?: () => void;
  onClick?: () => void;
}) {
  const client = useCharacterBuilderClient();
  const { t } = useTranslation();
  const [downloading, setDownloading] = useState(false);

  const loadThumbnail = useCallback(
    async (width: number, height: number, dpr: number) => {
      const blob = await client.getImageBytes(props.imageId);
      return prepareThumbnail(blob, width, height, dpr);
    },
    [client, props.imageId]
  );

  const onDownload = useCallback(() => {
    if (downloading) return;
    setDownloading(true);
    downloadImage(client, props.imageId)
      .catch(() => {
        /* best-effort; the tile still shows the image */
      })
      .finally(() => setDownloading(false));
  }, [client, props.imageId, downloading]);

  const labels: ImageTileLabels = {
    selected: t('imageTile.selected'),
    select: t('imageTile.select'),
    view: t('imageTile.view'),
    download: t('imageTile.download'),
    unavailable: t('imageTile.unavailable'),
  };

  return (
    <ImageTile
      imageId={props.imageId}
      loadThumbnail={loadThumbnail}
      alt={props.alt}
      label={props.label}
      selected={props.selected}
      onSelect={props.onSelect}
      onClick={props.onClick}
      onDownload={onDownload}
      downloading={downloading}
      labels={labels}
    />
  );
}
