// Entry. The game runs the legacy code (src/legacy) inside the Vite build; screens move to
// React one at a time (src/ui/mount.tsx) and rules to src/engine.
import './legacy/style.css';
import './index.css';
import body from './legacy/body.html?raw';
import { mountScreens, mountSound } from './ui/mount';

document.body.insertAdjacentHTML('afterbegin', body);
mountScreens();
mountSound();
await import('virtual:legacy-game');
