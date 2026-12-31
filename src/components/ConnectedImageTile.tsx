import { useCallback, useEffect, useRef, useState } from 'react';
import { useCharacterBuilderClient } from '@sudobility/characterbuilder_client';
import {
  downloadImage,
  prepareThumbnail,
} from '@sudobility/characterbuilder_lib';
import { ImageTile } from '@sudobility/characterbuilder_ui';

/**
 * Connects the presentational `ImageTile` to data: it measures the tile,
 * fetches the authed image bytes through the client, downscales them to the
 * measured size (lib's `prepareThumbnail`), owns the object URL, and wires a
 * themed download. The tile's labels come from `CharacterbuilderUiHost`.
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
  const { imageId } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const [tileSize, setTileSize] = useState({ width: 0, height: 0 });
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // The tile only ever asks for a larger thumbnail: a shrinking window keeps
  // the one it has.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const width = Math.ceil(rect.width);
      const height = Math.ceil(rect.height);
      if (width > 0 && height > 0) {
        setTileSize((previous) =>
          width > previous.width || height > previous.height
            ? {
                width: Math.max(width, previous.width),
                height: Math.max(height, previous.height),
              }
            : previous
        );
      }
    };
    measure();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null;
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (!tileSize.width || !tileSize.height) return;
    let revoked = false;
    let objectUrl: string | null = null;
    setUrl(null);
    setFailed(false);
    client
      .getImageBytes(imageId)
      .then((blob) =>
        prepareThumbnail(
          blob,
          tileSize.width,
          tileSize.height,
          window.devicePixelRatio || 1
        )
      )
      .then((prepared) => {
        if (revoked) {
          URL.revokeObjectURL(prepared);
          return;
        }
        objectUrl = prepared;
        setUrl(prepared);
      })
      .catch(() => {
        if (!revoked) setFailed(true);
      });

    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [client, imageId, tileSize.width, tileSize.height]);

  const onDownload = useCallback(() => {
    if (downloading) return;
    setDownloading(true);
    downloadImage(client, imageId)
      .catch(() => {
        /* best-effort; the tile still shows the image */
      })
      .finally(() => setDownloading(false));
  }, [client, imageId, downloading]);

  return (
    <div ref={containerRef}>
      <ImageTile
        src={url}
        failed={failed}
        alt={props.alt}
        label={props.label}
        selected={props.selected}
        onSelect={props.onSelect}
        onClick={props.onClick}
        onDownload={onDownload}
        downloading={downloading}
      />
    </div>
  );
}
