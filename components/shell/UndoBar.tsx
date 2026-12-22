import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Undo } from '../../hooks/useUndo';
import { Button } from '../Button';
import { EASE_OUT } from '../motion';

// Shows at the bottom for a few seconds after something was deleted
export const UndoBar: React.FC<{ undo: Undo | null }> = ({ undo }) => (
  <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center">
    <AnimatePresence>
      {undo && (
        <motion.div
          key={undo.at}
          role="status"
          className="pointer-events-auto flex items-center gap-3 h-12 pl-5 pr-2 rounded-full bg-solid border border-[var(--glass-edge)] shadow-pop text-[13.5px] font-medium"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }}
        >
          <span>{undo.label}</span>
          <Button variant="secondary" size="sm" onClick={undo.restore}>
            Undo
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);
