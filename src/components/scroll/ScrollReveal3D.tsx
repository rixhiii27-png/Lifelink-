import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface ScrollReveal3DProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  rotateX?: number;
  rotateY?: number;
  scale?: number;
  once?: boolean;
}

/**
 * Element-level 3D depth reveal using GPU-composited transform & opacity.
 */
export function ScrollReveal3D({
  children,
  className = '',
  delay = 0,
  y = 36,
  rotateX = 7,
  rotateY = 0,
  scale = 0.94,
  once = false,
}: ScrollReveal3DProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={`ll-perspective-stage ${className}`}>
      <motion.div
        initial={{ opacity: 0, y, rotateX, rotateY, scale }}
        whileInView={{ opacity: 1, y: 0, rotateX: 0, rotateY: 0, scale: 1 }}
        viewport={{ once, amount: 0.2 }}
        transition={{ duration: 0.65, delay, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: '50% 60%' }}
      >
        {children}
      </motion.div>
    </div>
  );
}
