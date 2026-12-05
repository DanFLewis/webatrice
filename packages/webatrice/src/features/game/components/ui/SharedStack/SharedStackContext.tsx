import { createContext, useContext } from 'react';

const SharedStackContext = createContext(false);

export const SharedStackProvider = SharedStackContext.Provider;

export function useSharedStackActive(): boolean {
  return useContext(SharedStackContext);
}
