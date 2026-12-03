import { useTranslation } from 'react-i18next';
import type { FaceSpec } from '@sudobility/characterbuilder_types';
import { useFullBodySheet } from '@sudobility/characterbuilder_lib';
import { FullBodyPanel, useNavigator } from '@sudobility/characterbuilder_ui';
import { ConnectedImageTile } from './ConnectedImageTile';

/**
 * Wires the presentational `FullBodyPanel` to its logic (`useFullBodySheet` from
 * lib), localization (`t`), and result navigation (the `Navigator` contract).
 */
export function ConnectedFullBodyPanel(props: {
  sourceImageId: string;
  characterId: string;
  baseSpec: FaceSpec;
  fromSheet?: boolean;
}) {
  const { t } = useTranslation();
  const nav = useNavigator();
  const sheet = useFullBodySheet(props);
  return (
    <FullBodyPanel
      sheet={sheet}
      localize={(key, params) => t(key, params ?? {})}
      renderResultImage={(img) => (
        <ConnectedImageTile
          imageId={img.id}
          alt={t('fullBody.resultAlt')}
          onClick={() => nav.go('portrait', { imageId: img.id })}
        />
      )}
    />
  );
}
