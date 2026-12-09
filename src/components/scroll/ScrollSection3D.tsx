import { useRef } from 'react';
import type { ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';

interface ScrollSection3DProps {
  children: ReactNode;
  className?: string;
  id?: string;
  /** Initial Y offset in px (default 76) */
  yOffset?: number;
  /** Initial perspective tilt in degrees (default 8.5, restrained to avoid text distortion) */
  rotateXDeg?: number;
  /** Initial scale (default 0.92) */
  initialScale?: number;
}

/**
 * ScrollSection3D — Bidirectional scroll-controlled 3D perspective section reveal.
 * Uses MotionValues directly on transform + opacity (zero React re-renders per scroll frame).
 * Works smoothly when scrolling both downward and upward, with automatic reduced-motion bypass.
 */
export function ScrollSection3D({
  children,
  className = '',
  id,
  yOffset = 76,
  rotateXDeg = 8.5,
  initialScale = 0.92,
}: ScrollSection3DProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 96%', 'start 32%'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.45,
  });

  const y = useTransform(smoothProgress, [0, 1], [yOffset, 0]);
  const rotateX = useTransform(smoothProgress, [0, 1], [rotateXDeg, 0]);
  const scale = useTransform(smoothProgress, [0, 1], [initialScale, 1]);
  const opacity = useTransform(smoothProgress, [0, 0.45, 1], [0.12, 0.82, 1]);

  if (prefersReducedMotion) {
    return (
      <section id={id} ref={sectionRef} className={className}>
        {children}
      </section>
    );
  }

  return (
    <section id={id} ref={sectionRef} className={`ll-perspective-stage ${className}`}>
      <motion.div
        style={{
          y,
          rotateX,
          scale,
          opacity,
          transformOrigin: '50% 0%',
        }}
      >
        {children}
      </motion.div>
    </section>
  );
}
