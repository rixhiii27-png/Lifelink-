import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

/**
 * Fixed hairline crimson scroll progress indicator using GPU scaleX only.
 */
export function ScrollProgressIndicator() {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  if (prefersReducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-16 z-50 h-[2px] bg-white/[0.05]"
    >
      <motion.div
        style={{ scaleX, transformOrigin: '0% 50%' }}
        className="h-full w-full bg-gradient-to-r from-[#660708] via-[#BA181B] to-[#E5383B]"
      />
    </div>
  );
}
