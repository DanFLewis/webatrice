import { imageCacheName, isAppCacheName } from './policy';

const PRELOAD_RELOAD_KEY = 'webatrice.preloadReloadAt';
const PRELOAD_RELOAD_COOLDOWN_MS = 30_000;
const VISIBILITY_UPDATE_COOLDOWN_MS = 60_000;

let updateAvailable = false;
let waitingWorker: ServiceWorker | null = null;
let reloadingForUpdate = false;
let cleanupWatchers: (() => void) | null = null;
const updateListeners = new Set<() => void>();

function setUpdateState(available: boolean, waiting: ServiceWorker | null): void {
  waitingWorker = waiting;
  if (updateAvailable !== available) {
    updateAvailable = available;
    updateListeners.forEach((listener) => listener());
  }
}

export function subscribeAppUpdate(listener: () => void): () => void {
  updateListeners.add(listener);
  return () => {
    updateListeners.delete(listener);
  };
}

export function getAppUpdateAvailable(): boolean {
  return updateAvailable;
}

export function resetAppUpdateStateForTests(): void {
  cleanupWatchers?.();
  cleanupWatchers = null;
  updateAvailable = false;
  waitingWorker = null;
  reloadingForUpdate = false;
  updateListeners.clear();
}

export function applyAppUpdate(reload: () => void = () => location.reload()): void {
  if (waitingWorker) {
    reloadingForUpdate = true;
    waitingWorker.postMessage('ACTIVATE_ON_LOAD');
    return;
  }
  reload();
}

export function isDisabled(search: string, storage: Pick<Storage, 'getItem'>): boolean {
  if (new URLSearchParams(search).has('sw-disable')) {
    return true;
  }
  try {
    return storage.getItem('sw-disable') !== null;
  } catch {
    return false;
  }
}

export async function clearAppCaches(base: string): Promise<void> {
  if (!('caches' in globalThis)) {
    return;
  }
  await Promise.all(
    (await caches.keys())
      .filter((name) => isAppCacheName(name, base))
      .map((name) => caches.delete(name)),
  );
}

export async function clearImageCache(base: string): Promise<void> {
  if (!('caches' in globalThis)) {
    return;
  }
  await caches.delete(imageCacheName(base));
}

function attachControllerChangeListener(reload: () => void): () => void {
  const sw = navigator.serviceWorker;
  const onControllerChange = () => {
    if (reloadingForUpdate) {
      reloadingForUpdate = false;
      reload();
    }
  };
  sw.addEventListener?.('controllerchange', onControllerChange);
  return () => sw.removeEventListener?.('controllerchange', onControllerChange);
}

function watchRegistration(
  registration: ServiceWorkerRegistration,
  reload: () => void,
): void {
  cleanupWatchers?.();
  const cleanups: Array<() => void> = [attachControllerChangeListener(reload)];

  const onWorkerInstalled = (worker: ServiceWorker | null) => {
    if (!worker || !navigator.serviceWorker.controller || reloadingForUpdate) {
      return;
    }
    setUpdateState(true, worker);
  };

  if (registration.waiting) {
    onWorkerInstalled(registration.waiting);
  }

  const onUpdateFound = () => {
    const installing = registration.installing;
    if (!installing) {
      return;
    }
    const onStateChange = () => {
      if (installing.state === 'installed') {
        onWorkerInstalled(registration.waiting ?? installing);
      }
    };
    installing.addEventListener?.('statechange', onStateChange);
  };
  registration.addEventListener?.('updatefound', onUpdateFound);
  cleanups.push(() => registration.removeEventListener?.('updatefound', onUpdateFound));

  if (typeof document !== 'undefined' && typeof registration.update === 'function') {
    let lastChecked = Date.now();
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      const now = Date.now();
      if (now - lastChecked < VISIBILITY_UPDATE_COOLDOWN_MS) {
        return;
      }
      lastChecked = now;
      void registration.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    cleanups.push(() => document.removeEventListener('visibilitychange', onVisibilityChange));
  }

  cleanupWatchers = () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}

export async function configureServiceWorker(
  base: string,
  disable: boolean,
  options: { clearImages?: boolean; reload?: () => void } = {},
) {
  const scope = new URL(base, location.href).href;
  const reload = options.reload ?? (() => location.reload());
  if (disable) {
    cleanupWatchers?.();
    cleanupWatchers = null;
    const registrations = (await navigator.serviceWorker.getRegistrations())
      .filter((registration) => registration.scope === scope);
    for (const registration of registrations) {
      const payload = options.clearImages ? { type: 'DISABLE', clearImages: true } : 'DISABLE';
      for (const target of [registration.active, registration.waiting, registration.installing]) {
        target?.postMessage(payload);
      }
      await registration.unregister();
    }
    await clearAppCaches(base);
    if (options.clearImages) {
      await clearImageCache(base);
    }
    return;
  }
  const existing = await navigator.serviceWorker.getRegistration(scope);
  if (existing?.scope === scope && existing.waiting) {
    cleanupWatchers?.();
    cleanupWatchers = attachControllerChangeListener(reload);
    reloadingForUpdate = true;
    existing.waiting.postMessage('ACTIVATE_ON_LOAD');
  }
  const registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' });
  if (registration) {
    watchRegistration(registration, reload);
  }
}

export function installPreloadErrorRecovery(
  base: string,
  options: {
    target?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
    storage?: Pick<Storage, 'getItem' | 'setItem'>;
    now?: () => number;
    reload?: () => void;
  } = {},
): () => void {
  const target = options.target ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) {
    return () => undefined;
  }
  const now = options.now ?? (() => Date.now());
  const reload = options.reload ?? (() => location.reload());
  const handler = (event: Event) => {
    const timestamp = now();
    try {
      const storage = options.storage ?? sessionStorage;
      const previous = Number(storage.getItem(PRELOAD_RELOAD_KEY) ?? '0');
      if (Number.isFinite(previous) && previous > 0 && timestamp - previous < PRELOAD_RELOAD_COOLDOWN_MS) {
        return;
      }
      storage.setItem(PRELOAD_RELOAD_KEY, String(timestamp));
    } catch {
      // Storage may be unavailable under strict privacy settings; still recover once.
    }
    event.preventDefault();
    void (async () => {
      if ('serviceWorker' in navigator) {
        const scope = new URL(base, location.href).href;
        const reg = await navigator.serviceWorker.getRegistration(scope).catch(() => undefined);
        reg?.waiting?.postMessage('ACTIVATE_ON_LOAD');
      }
      await clearAppCaches(base).catch(() => undefined);
      reload();
    })();
  };
  target.addEventListener('vite:preloadError', handler);
  return () => target.removeEventListener('vite:preloadError', handler);
}

export function registerAfterPaint() {
  if (!import.meta.env.PROD || import.meta.env.MODE === 'test') {
    return;
  }
  installPreloadErrorRecovery(import.meta.env.BASE_URL);
  if (!('serviceWorker' in navigator)) {
    return;
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const params = new URLSearchParams(location.search);
    let disable = params.has('sw-disable');
    const clearImages = params.get('sw-disable') === 'all';
    try {
      disable = isDisabled(location.search, localStorage);
    } catch {
      // Some browser privacy settings deny access to localStorage itself.
    }
    void configureServiceWorker(import.meta.env.BASE_URL, disable, { clearImages }).catch(() => undefined);
  }));
}
