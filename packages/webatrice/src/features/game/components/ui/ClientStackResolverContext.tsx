import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react';

import type { PlayerCardViewModel } from './PlayerBoard/playerBoard.types';
import type { SeatCardMeta } from './PlayerBoard/useSeatCardMetadata';

/**
 * True for an ability token the server put on the stack (Command_ActivateAbility): it carries the card's
 * name, so name-keyed client resolvers must not claim it. The server marks it with an "Ability: ..." annotation.
 */
export function isServerAbilityToken(card: { annotation?: string; abilityToken?: boolean } | null | undefined): boolean {
  return card?.abilityToken === true || (card?.annotation?.startsWith('Ability: ') ?? false);
}

export type ClientStackResolverFn = (card: PlayerCardViewModel, meta?: SeatCardMeta) => boolean;

export interface ClientStackResolverRegistry {
  registerResolver: (resolver: ClientStackResolverFn) => () => void;
  tryResolveStackCard: (card: PlayerCardViewModel, meta?: SeatCardMeta) => boolean;
}

const NOOP_REGISTRY: ClientStackResolverRegistry = {
  registerResolver: () => () => {},
  tryResolveStackCard: () => false,
};

const ClientStackResolverContext = createContext<ClientStackResolverRegistry>(NOOP_REGISTRY);

export function ClientStackResolverProvider({ children }: { children: ReactNode }) {
  const resolverRef = useRef<ClientStackResolverFn | null>(null);
  const registry = useMemo<ClientStackResolverRegistry>(
    () => ({
      registerResolver: (resolver) => {
        resolverRef.current = resolver;
        return () => {
          if (resolverRef.current === resolver) {
            resolverRef.current = null;
          }
        };
      },
      tryResolveStackCard: (card, meta) => resolverRef.current?.(card, meta) ?? false,
    }),
    [],
  );

  return (
    <ClientStackResolverContext.Provider value={registry}>
      {children}
    </ClientStackResolverContext.Provider>
  );
}

export function useClientStackResolver(): ClientStackResolverRegistry {
  return useContext(ClientStackResolverContext);
}
