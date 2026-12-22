import { useTranslation } from 'react-i18next';
import type { FaceSpec, GenerationParams } from '@sudobility/characterbuilder_types';
import { useVariation } from '@sudobility/characterbuilder_lib';
import { VariationPanel, useNavigator } from '@sudobility/characterbuilder_ui';
import { ConnectedImageTile } from './ConnectedImageTile';

/**
 * Wires the presentational `VariationPanel` to its logic (`useVariation` from
 * lib), localization (`t`), and result navigation (the `Navigator` contract).
 */
export function ConnectedVariationPanel(props: {
  sourceImageId: string;
  characterId: string;
  baseSpec: FaceSpec;
  baseParams?: GenerationParams;
}) {
  const { t } = useTranslation();
  const nav = useNavigator();
  const variation = useVariation({
    ...props,
    hairstyleAssetBase: new URL(import.meta.env.BASE_URL, window.location.origin).href,
  });
  return (
    <VariationPanel
      variation={variation}
      localize={(key, params) => t(key, params ?? {})}
      renderResultImage={(img) => (
        <ConnectedImageTile
          imageId={img.id}
          alt={t('variation.resultAlt')}
          onClick={() => nav.go('portrait', { imageId: img.id })}
        />
      )}
    />
  );
}
