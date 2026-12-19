import { AnimatePresence, motion } from 'motion/react';
import { useGame } from '../store/game';
import { Title } from './screens/Title';
import { Hq } from './screens/Hq';

export function App() {
  const view = useGame((g) => g.view);
  const note = useGame((g) => g.note);
  return (
    <main className="min-h-dvh">
      <AnimatePresence mode="wait">
        <motion.div key={view} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.18 }}>
          {view === 'title' ? <Title /> : <Hq />}
        </motion.div>
      </AnimatePresence>
      <p role="status" className="fixed bottom-2 left-3 text-sm text-mute">{note}</p>
    </main>
  );
}
