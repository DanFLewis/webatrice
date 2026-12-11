import type { ReactNode } from 'react';

import type { FoilFinish } from '@app/types';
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

/** A foil finish laid over a card image it sits beside (the image's parent must be positioned). */
export function FoilLayer({ finish, className = '' }: { finish: FoilFinish; className?: string }) {
  return <span className={`foil-surface foil-layer ${className}`} data-foil={finish} aria-hidden />;
}
