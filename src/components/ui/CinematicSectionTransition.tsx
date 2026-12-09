import type { ReactNode } from 'react';
import { motion } from 'motion/react';

interface CinematicSectionTransitionProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  id?: string;
}

/**
 * Reusable viewport-aware section entrance using GPU-composited opacity + translateY.
 */
export function CinematicSectionTransition({
  children,
  className = '',
  delay = 0,
  id,
}: CinematicSectionTransitionProps) {
  return (
    <motion.div
      id={id}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.72, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
