// Entry. Today the game runs the legacy code (src/legacy) inside the Vite build, so it plays
// exactly like the live artifact. Screens and rules move to src/engine + src/ui step by step.
import './legacy/style.css';
import body from './legacy/body.html?raw';

document.body.insertAdjacentHTML('afterbegin', body);
await import('virtual:legacy-game');
