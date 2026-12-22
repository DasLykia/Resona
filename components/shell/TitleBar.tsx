import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface TitleBarProps {
  status?: string;
  onDark?: boolean; // the tour has dimmed the window behind the buttons
}

const Glyph: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.4}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

// Resona's own minimize, maximize/restore and close, as round buttons in the One UI style (installed app only)
const WindowButtons: React.FC<{ onDark?: boolean }> = ({ onDark }) => {
  const w = window.resonaWindow;
  const [maximized, setMaximized] = useState(true);
  useEffect(() => w?.onMaximized?.(setMaximized), [w]);
  if (!w?.minimize) return null;
  const base = `no-drag pointer-events-auto w-9 h-7 grid place-items-center rounded-full transition-colors active:scale-[0.95] ${onDark ? 'text-white/75' : 'text-text-muted'}`;
  const hover = onDark
    ? 'hover:text-white hover:bg-white/15'
    : 'hover:text-text hover:bg-text/[0.08]';
  return (
    <div className="ml-auto flex items-center gap-1">
      <button
        onClick={w.minimize}
        aria-label="Minimize"
        title="Minimize"
        className={`${base} ${hover}`}
      >
        <Glyph>
          <path d="M2.5 6h7" />
        </Glyph>
      </button>
      <button
        onClick={w.toggleMaximize}
        aria-label={maximized ? 'Restore down' : 'Maximize'}
        title={maximized ? 'Restore down' : 'Maximize'}
        className={`${base} ${hover}`}
      >
        <Glyph>
          {maximized ? (
            <>
              <rect x="2.5" y="4" width="5.5" height="5.5" rx="1.2" />
              <path d="M4.5 4V3.2c0-.4.3-.7.7-.7h3.6c.4 0 .7.3.7.7v3.6c0 .4-.3.7-.7.7H8" />
            </>
          ) : (
            <rect x="2.5" y="2.5" width="7" height="7" rx="1.5" />
          )}
        </Glyph>
      </button>
      <button
        onClick={w.close}
        aria-label="Close"
        title="Close"
        className={`${base} hover:text-white hover:bg-[oklch(0.58_0.2_25)]`}
      >
        <Glyph>
          <path d="M3 3l6 6M9 3l-6 6" />
        </Glyph>
      </button>
    </div>
  );
};

// Draggable title strip over the top of the window; double-click maximizes (Windows handles that on drag regions)
export const TitleBar: React.FC<TitleBarProps> = ({ status, onDark }) => (
  <header className="drag absolute top-0 inset-x-0 z-50 h-[var(--titlebar-h)] flex items-center gap-2.5 pl-[calc(var(--sidebar-w)+32px)] pr-2 select-none pointer-events-none">
    <AnimatePresence mode="wait" initial={false}>
      {status && (
        <motion.span
          key={status}
          className="text-[12px] text-text-muted truncate"
          initial={{ opacity: 0, filter: 'blur(3px)' }}
          animate={{ opacity: 1, filter: 'blur(0px)', transition: { duration: 0.2 } }}
          exit={{ opacity: 0, filter: 'blur(3px)', transition: { duration: 0.16 } }}
        >
          {status}
        </motion.span>
      )}
    </AnimatePresence>
    <WindowButtons onDark={onDark} />
  </header>
);
