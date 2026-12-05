import {
  applyAppUpdate,
  clearAppCaches,
  clearImageCache,
  configureServiceWorker,
  getAppUpdateAvailable,
  installPreloadErrorRecovery,
  isDisabled,
  registerAfterPaint,
  resetAppUpdateStateForTests,
  subscribeAppUpdate,
} from './register';

afterEach(() => {
  resetAppUpdateStateForTests();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function setup(options: { hasController?: boolean; waitingOnLoad?: boolean } = {}) {
  const scope = new URL('/Webatrice/', location.href).href;
  const active = { postMessage: vi.fn() };
  const waiting = options.waitingOnLoad === false ? null : { postMessage: vi.fn() };
  const regListeners = new Map<string, Set<() => void>>();
  const swListeners = new Map<string, Set<() => void>>();
  const registration = {
    scope,
    active,
    waiting,
    installing: null as null | { state: string; postMessage: ReturnType<typeof vi.fn>; addEventListener: ReturnType<typeof vi.fn> },
    unregister: vi.fn().mockResolvedValue(true),
    update: vi.fn().mockResolvedValue(undefined),
    addEventListener: vi.fn((type: string, cb: () => void) => {
      if (!regListeners.has(type)) {
        regListeners.set(type, new Set());
      }
      regListeners.get(type)!.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: () => void) => {
      regListeners.get(type)?.delete(cb);
    }),
  };
  const unrelated = { scope: new URL('/other/', location.href).href, unregister: vi.fn() };
  const serviceWorker = {
    controller: options.hasController ? active : null,
    register: vi.fn().mockResolvedValue(registration),
    getRegistration: vi.fn().mockResolvedValue(registration),
    getRegistrations: vi.fn().mockResolvedValue([registration, unrelated]),
    addEventListener: vi.fn((type: string, cb: () => void) => {
      if (!swListeners.has(type)) {
        swListeners.set(type, new Set());
      }
      swListeners.get(type)!.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: () => void) => {
      swListeners.get(type)?.delete(cb);
    }),
  };
  vi.stubGlobal('navigator', { serviceWorker });
  return {
    serviceWorker,
    registration,
    unrelated,
    active,
    waiting,
    emitReg: (type: string) => regListeners.get(type)?.forEach((cb) => cb()),
    emitSw: (type: string) => swListeners.get(type)?.forEach((cb) => cb()),
  };
}

it('activates an already waiting update on this load, registers with updateViaCache=none, and reloads on controllerchange', async () => {
  const { serviceWorker, waiting, emitSw } = setup({ hasController: true });
  const reload = vi.fn();
  await configureServiceWorker('/Webatrice/', false, { reload });
  expect(waiting!.postMessage).toHaveBeenCalledExactlyOnceWith('ACTIVATE_ON_LOAD');
  expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith('/Webatrice/sw.js', {
    scope: '/Webatrice/', updateViaCache: 'none',
  });
  expect(getAppUpdateAvailable()).toBe(false);
  emitSw('controllerchange');
  expect(reload).toHaveBeenCalledOnce();
});

it('notifies subscribers when a new worker installs mid-session and activates+reloads on applyAppUpdate', async () => {
  const { registration, emitReg, emitSw } = setup({ hasController: true, waitingOnLoad: false });
  const reload = vi.fn();
  const listener = vi.fn();
  const unsub = subscribeAppUpdate(listener);

  await configureServiceWorker('/Webatrice/', false, { reload });
  expect(getAppUpdateAvailable()).toBe(false);

  const stateListeners: Array<() => void> = [];
  const nextWorker = {
    state: 'installing',
    postMessage: vi.fn(),
    addEventListener: vi.fn((_type: string, cb: () => void) => {
      stateListeners.push(cb);
    }),
  };
  registration.installing = nextWorker;
  emitReg('updatefound');
  nextWorker.state = 'installed';
  stateListeners.forEach((cb) => cb());

  expect(getAppUpdateAvailable()).toBe(true);
  expect(listener).toHaveBeenCalledOnce();

  applyAppUpdate(reload);
  expect(nextWorker.postMessage).toHaveBeenCalledExactlyOnceWith('ACTIVATE_ON_LOAD');
  expect(reload).not.toHaveBeenCalled();

  emitSw('controllerchange');
  expect(reload).toHaveBeenCalledOnce();
  unsub();
});

it('unregisters and clears only app caches for this deployment, preserving cached card images by default', async () => {
  const { serviceWorker, registration, unrelated, active, waiting } = setup();
  const cacheStorage = {
    keys: vi.fn().mockResolvedValue(['webatrice:/Webatrice/:old', 'webatrice:/Webatrice/:images', 'unrelated']),
    delete: vi.fn().mockResolvedValue(true),
  };
  vi.stubGlobal('caches', cacheStorage);
  await configureServiceWorker('/Webatrice/', true);
  expect(active.postMessage).toHaveBeenCalledWith('DISABLE');
  expect(waiting!.postMessage).toHaveBeenCalledWith('DISABLE');
  expect(registration.unregister).toHaveBeenCalledOnce();
  expect(unrelated.unregister).not.toHaveBeenCalled();
  expect(cacheStorage.delete.mock.calls).toEqual([['webatrice:/Webatrice/:old']]);
  expect(serviceWorker.register).not.toHaveBeenCalled();
});

it('clears the image cache only when explicitly requested', async () => {
  const { active } = setup();
  const cacheStorage = {
    keys: vi.fn().mockResolvedValue(['webatrice:/Webatrice/:old', 'webatrice:/Webatrice/:images']),
    delete: vi.fn().mockResolvedValue(true),
  };
  vi.stubGlobal('caches', cacheStorage);
  await configureServiceWorker('/Webatrice/', true, { clearImages: true });
  expect(active.postMessage).toHaveBeenCalledWith({ type: 'DISABLE', clearImages: true });
  expect(cacheStorage.delete.mock.calls).toEqual([
    ['webatrice:/Webatrice/:old'],
    ['webatrice:/Webatrice/:images'],
  ]);

  cacheStorage.delete.mockClear();
  await clearAppCaches('/Webatrice/');
  expect(cacheStorage.delete.mock.calls).toEqual([['webatrice:/Webatrice/:old']]);

  cacheStorage.delete.mockClear();
  await clearImageCache('/Webatrice/');
  expect(cacheStorage.delete.mock.calls).toEqual([['webatrice:/Webatrice/:images']]);
});

it('recovers from vite:preloadError by activating waiting SW, clearing app caches only, and reloading with cooldown', async () => {
  const { waiting } = setup();
  const cacheStorage = {
    keys: vi.fn().mockResolvedValue(['webatrice:/Webatrice/:stale', 'webatrice:/Webatrice/:images']),
    delete: vi.fn().mockResolvedValue(true),
  };
  vi.stubGlobal('caches', cacheStorage);
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  const reload = vi.fn();
  let clock = 100_000;
  const dispose = installPreloadErrorRecovery('/Webatrice/', { storage, now: () => clock, reload });

  const first = new Event('vite:preloadError', { cancelable: true });
  window.dispatchEvent(first);
  expect(first.defaultPrevented).toBe(true);
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
  expect(waiting!.postMessage).toHaveBeenCalledWith('ACTIVATE_ON_LOAD');
  expect(cacheStorage.delete.mock.calls).toEqual([['webatrice:/Webatrice/:stale']]);

  // Within cooldown: does not reload loop.
  clock += 5_000;
  const second = new Event('vite:preloadError', { cancelable: true });
  window.dispatchEvent(second);
  expect(second.defaultPrevented).toBe(false);
  expect(reload).toHaveBeenCalledOnce();

  // After cooldown: recovers again.
  clock += 30_000;
  const third = new Event('vite:preloadError', { cancelable: true });
  window.dispatchEvent(third);
  expect(third.defaultPrevented).toBe(true);
  await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
  dispose();
});

it('accepts a query parameter or any present localStorage flag, including when storage is denied', () => {
  expect(isDisabled('?sw-disable', { getItem: () => null })).toBe(true);
  expect(isDisabled('', { getItem: () => '1' })).toBe(true);
  expect(isDisabled('', { getItem: () => '' })).toBe(true);
  expect(isDisabled('', { getItem: () => null })).toBe(false);
  expect(isDisabled('', { getItem: () => {
    throw new Error('denied');
  } })).toBe(false);
});

it.each([[false, 'development'], [true, 'test']])('never registers for PROD=%s MODE=%s', (prod, mode) => {
  setup();
  vi.stubEnv('PROD', prod);
  vi.stubEnv('MODE', mode);
  const frame = vi.fn();
  vi.stubGlobal('requestAnimationFrame', frame);
  registerAfterPaint();
  expect(frame).not.toHaveBeenCalled();
});

it('waits until after a paint opportunity before registering production builds', async () => {
  const { serviceWorker } = setup();
  vi.stubEnv('PROD', true);
  vi.stubEnv('MODE', 'production');
  vi.stubEnv('BASE_URL', '/Webatrice/');
  const callbacks: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => callbacks.push(callback));
  registerAfterPaint();
  expect(serviceWorker.getRegistration).not.toHaveBeenCalled();
  callbacks.shift()!(0);
  expect(serviceWorker.getRegistration).not.toHaveBeenCalled();
  callbacks.shift()!(16);
  await vi.waitFor(() => expect(serviceWorker.register).toHaveBeenCalledOnce());
});
