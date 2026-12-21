import { createRoot } from 'react-dom/client';
import { EmbeddedHeadBuilder } from '@sudobility/characterbuilder_ui';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <EmbeddedHeadBuilder assetBase={import.meta.env.BASE_URL} />
);
