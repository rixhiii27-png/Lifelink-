import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

/**
 * Brief, refined obsidian loading curtain with crimson erythrocyte emblem.
 * Automatically bypassed when prefers-reduced-motion is active or after initial mount.
 */
export function ThreeDLoadingScreen() {
  const prefersReducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !prefersReducedMotion);

  useEffect(() => {
    if (prefersReducedMotion) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 480);
    return () => window.clearTimeout(timer);
  }, [prefersReducedMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="lifelink-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0B090A]"
          aria-hidden="true"
        >
          <div className="flex flex-col items-center gap-5">
            <motion.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-white/12 bg-[#161A1D]"
            >
              <svg viewBox="0 0 48 48" className="h-9 w-9">
                <defs>
                  <radialGradient id="ll-load-cell" cx="38%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#E5383B" />
                    <stop offset="60%" stopColor="#BA181B" />
                    <stop offset="100%" stopColor="#660708" />
                  </radialGradient>
                </defs>
                <circle cx="24" cy="24" r="18" fill="url(#ll-load-cell)" />
                <ellipse cx="24" cy="24" rx="8.5" ry="6.5" fill="#660708" fillOpacity="0.65" />
                <path d="M13 15c3.5-3.2 8.5-4.5 13-3.5" stroke="#FFFFFF" strokeOpacity="0.38" strokeWidth="1.6" strokeLinecap="round" fill="none" />
              </svg>
            </motion.div>

            <div className="text-center">
              <p className="font-display text-sm font-semibold tracking-[0.26em] text-white uppercase">
                LifeLink
              </p>
              <div className="mt-2.5 h-[2px] w-36 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: '0%' }}
                  transition={{ duration: 0.44, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full w-full bg-gradient-to-r from-[#660708] via-[#BA181B] to-[#E5383B]"
                />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
