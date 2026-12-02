import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
};

/**
 * Charge des données réelles avec états de chargement, rafraîchissement
 * et messages d'erreur. Aucune donnée de remplacement n'est inventée.
 */
export function useAsyncData<T>(
  loader: () => Promise<T>,
  deps: unknown[] = [],
  options: { enabled?: boolean } = {},
) {
  const enabled = options.enabled !== false;
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    loading: enabled,
    refreshing: false,
    error: null,
  });
  const mounted = useRef(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      if (!enabled) return;
      setState((prev) => ({
        ...prev,
        loading: mode === 'initial' ? prev.data === null : prev.loading,
        refreshing: mode === 'refresh',
        error: mode === 'initial' ? null : prev.error,
      }));
      try {
        const data = await loaderRef.current();
        if (!mounted.current) return;
        setState({ data, loading: false, refreshing: false, error: null });
      } catch (error) {
        if (!mounted.current) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          refreshing: false,
          error: error instanceof Error ? error.message : 'Erreur inconnue.',
        }));
      }
    },
    [enabled],
  );

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, loading: false, refreshing: false, error: null });
      return;
    }
    void run('initial');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  const reload = useCallback(() => run('initial'), [run]);
  const refresh = useCallback(() => run('refresh'), [run]);
  const silentReload = useCallback(() => run('silent'), [run]);

  return useMemo(
    () => ({ ...state, reload, refresh, silentReload, setData: (data: T | null) => setState((prev) => ({ ...prev, data })) }),
    [state, reload, refresh, silentReload],
  );
}

export function useDebounced<T>(value: T, delay = 320): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Compteur de temps relatif qui se rafraîchit tout seul. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
