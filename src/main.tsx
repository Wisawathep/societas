import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './ui/App';
import { useGame } from './store/game';
import { useDb } from './platform/claude';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
void useDb().then((db) => useGame.getState().boot(db));
