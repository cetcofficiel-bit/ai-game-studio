import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './studio/studio.css';
import './style.css';
import { Game } from './game';
import { exposeBridge } from './studio/test-bridge';
import { App } from './ui/App';

// La partie vit hors de React : un re-rendu ne peut ni la dupliquer ni la perdre.
const game = new Game();
game.start();
createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App game={game} />
  </StrictMode>,
);
exposeBridge({
  snapshot: () => ({ ...game.getView().sim, speed: game.getView().speed }),
  perf: () => game.cost.report(),
});
