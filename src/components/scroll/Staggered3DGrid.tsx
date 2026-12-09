import type { ReactNode } from 'react';

interface Staggered3DGridProps {
  children: ReactNode;
  className?: string;
}

/**
 * Perspective-enabled grid container for staggered 3D DepthCard entrances.
 */
export function Staggered3DGrid({
  children,
  className = 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3',
}: Staggered3DGridProps) {
  return <div className={`ll-perspective-stage ${className}`}>{children}</div>;
}
