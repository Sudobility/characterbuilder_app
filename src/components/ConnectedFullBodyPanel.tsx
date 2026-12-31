import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { FaceSpec } from '@sudobility/characterbuilder_types';
import { useFullBodySheet } from '@sudobility/characterbuilder_lib';
import { FullBodyPanel } from '@sudobility/characterbuilder_ui';
import { useNavigator } from '../routing';
import { ConnectedImageTile } from './ConnectedImageTile';

/**
 * Wires the presentational `FullBodyPanel` to its logic (`useFullBodySheet`
 * from lib), result navigation (the `Navigator` contract) and the browser's
 * file picker for clothing photos (a hidden file input the panel's "Add
 * photo" button opens). The panel's texts come from `CharacterbuilderUiHost`.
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
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <>
      <FullBodyPanel
        sheet={sheet}
        onAddClothing={() => fileInput.current?.click()}
        renderResultImage={(img) => (
          <ConnectedImageTile
            imageId={img.id}
            alt={t('fullBody.resultAlt')}
            onClick={() => nav.go('portrait', { imageId: img.id })}
          />
        )}
      />
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          sheet.addClothing(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );
}
