import { createRoot } from 'react-dom/client';
import { EmbeddedHeadBuilder } from './components/head/EmbeddedHeadBuilder';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <EmbeddedHeadBuilder assetBase={import.meta.env.BASE_URL} />
);
