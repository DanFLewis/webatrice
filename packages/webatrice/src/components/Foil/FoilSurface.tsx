import type { ReactNode } from 'react';

import type { FoilFinish } from './foilFinish';
import './Foil.css';

export interface FoilSurfaceProps {
  /** The finish to draw; undefined draws a plain (non-foil) card. */
  finish?: FoilFinish;
  className?: string;
  children: ReactNode;
}

/** Wraps a card face and lays its foil finish over it (webatrice#287). The layer never takes pointer events. */
export function FoilSurface({ finish, className = '', children }: FoilSurfaceProps) {
  return (
    <span className={`block ${finish ? 'foil-surface' : ''} ${className}`} data-foil={finish}>
      {children}
    </span>
  );
}
