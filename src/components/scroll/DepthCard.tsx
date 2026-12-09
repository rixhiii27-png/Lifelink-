import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface DepthCardProps {
  children: ReactNode;
  className?: string;
  index?: number;
  maxTilt?: number;
  enableHoverTilt?: boolean;
  onClick?: () => void;
}

/**
 * DepthCard — Zero-re-render 3D depth card with staggered entrance.
 * Desktop pointer tilt writes directly to DOM transforms inside requestAnimationFrame
 * (0 React state updates on mousemove), and cleanly degrades to touch-press feedback on mobile.
 */
export function DepthCard({
  children,
  className = '',
  index = 0,
  maxTilt = 6.5,
  enableHoverTilt = true,
  onClick,
}: DepthCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enableHoverTilt || prefersReducedMotion) return;
    const outer = outerRef.current;
    const inner = innerRef.current;
    const glow = glowRef.current;
    if (!outer || !inner) return;

    // Only attach hover tilt on fine-pointer desktop devices
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let rafId = 0;
    let nextRx = 0;
    let nextRy = 0;
    let nextGx = 50;
    let nextGy = 50;
    let hovering = false;

    const applyTransform = () => {
      rafId = 0;
      if (!inner) return;
      if (hovering) {
        inner.style.transform = `rotateX(${nextRx.toFixed(2)}deg) rotateY(${nextRy.toFixed(2)}deg) translate3d(0, -2px, 8px)`;
        if (glow) {
          glow.style.opacity = '1';
          glow.style.background = `radial-gradient(260px circle at ${nextGx.toFixed(1)}% ${nextGy.toFixed(1)}%, rgba(229, 56, 59, 0.14), transparent 65%)`;
        }
      } else {
        inner.style.transform = 'rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)';
        if (glow) {
          glow.style.opacity = '0';
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = outer.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      nextRx = (0.5 - py) * maxTilt * 2;
      nextRy = (px - 0.5) * maxTilt * 2;
      nextGx = px * 100;
      nextGy = py * 100;
      hovering = true;
      if (!rafId) rafId = requestAnimationFrame(applyTransform);
    };

    const onPointerLeave = () => {
      hovering = false;
      if (!rafId) rafId = requestAnimationFrame(applyTransform);
    };

    outer.addEventListener('pointermove', onPointerMove, { passive: true });
    outer.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      outer.removeEventListener('pointermove', onPointerMove);
      outer.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [enableHoverTilt, maxTilt, prefersReducedMotion]);

  const delay = Math.min(index * 0.065, 0.42);
  const initialRotateY = index % 2 === 0 ? -5 : 5;

  return (
    <motion.div
      ref={outerRef}
      onClick={onClick}
      initial={
        prefersReducedMotion
          ? undefined
          : { opacity: 0, y: 34, rotateX: 8, rotateY: initialRotateY, scale: 0.93 }
      }
      whileInView={
        prefersReducedMotion
          ? undefined
          : { opacity: 1, y: 0, rotateX: 0, rotateY: 0, scale: 1 }
      }
      viewport={{ once: false, amount: 0.18 }}
      transition={{ duration: 0.58, delay, ease: [0.16, 1, 0.3, 1] }}
      style={{ perspective: '950px' }}
      className="h-full"
    >
      <div
        ref={innerRef}
        className={`relative h-full overflow-hidden rounded-2xl border border-white/12 bg-gradient-to-b from-[#161A1D] to-[#0B090A] transition-[transform,border-color] duration-200 ease-out hover:border-[#E5383B]/45 active:scale-[0.99] ${className}`}
      >
        <div
          ref={glowRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200"
        />
        <div className="relative z-10 h-full">{children}</div>
      </div>
    </motion.div>
  );
}
