import type { HTMLAttributes, ReactNode } from 'react';
import './Surface.css';

export type SurfaceLevel = 'lowest' | 'low' | 'container' | 'high' | 'hero';
export type SurfaceElevation = 0 | 1 | 2 | 3;
export type SurfaceRadius = 'md' | 'lg' | 'xl' | 'hero';

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  level?: SurfaceLevel;
  elevation?: SurfaceElevation;
  radius?: SurfaceRadius;
  bordered?: boolean;
  padded?: boolean;
  children: ReactNode;
}

export function Surface({
  level = 'lowest',
  elevation = 0,
  radius = 'lg',
  bordered = false,
  padded = true,
  className = '',
  children,
  ...props
}: SurfaceProps) {
  return (
    <div
      className={`cd-surface cd-surface--${level} cd-surface--elev-${elevation} cd-surface--radius-${radius} ${
        bordered ? 'is-bordered' : ''
      } ${padded ? 'is-padded' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
