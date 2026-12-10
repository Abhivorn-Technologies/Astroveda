import { useSyncExternalStore } from 'react';

/**
 * Tiny observable store used for in-memory mock data.
 * Replace the service functions that call `set` with real API calls later;
 * components only depend on `useStore` and the service layer.
 */
export interface Store<T> {
  get: () => T;
  set: (updater: (state: T) => T) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (updater) => {
      state = updater(state);
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get);
}

/** Simulates network latency so loading states are exercised. */
export function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(value), ms);
  });
}
