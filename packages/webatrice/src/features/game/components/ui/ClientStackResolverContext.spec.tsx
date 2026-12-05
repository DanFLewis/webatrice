import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  ClientStackResolverProvider,
  useClientStackResolver,
} from './ClientStackResolverContext';

describe('ClientStackResolverContext', () => {
  it('returns false when no provider or resolver is registered', () => {
    const { result } = renderHook(() => useClientStackResolver());
    expect(result.current.tryResolveStackCard({ id: '1', name: 'Replenish', scryfallId: '' })).toBe(false);
  });

  it('routes stack cards to the registered resolver and cleans up on unregister', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ClientStackResolverProvider>{children}</ClientStackResolverProvider>
    );
    const { result } = renderHook(() => useClientStackResolver(), { wrapper });
    const handler = vi.fn(() => true);

    let unregister = () => {};
    act(() => {
      unregister = result.current.registerResolver(handler);
    });

    const card = { id: '5', name: 'Replenish', scryfallId: '' };
    expect(result.current.tryResolveStackCard(card)).toBe(true);
    expect(handler).toHaveBeenCalledWith(card, undefined);

    act(() => unregister());
    expect(result.current.tryResolveStackCard(card)).toBe(false);
  });
});
