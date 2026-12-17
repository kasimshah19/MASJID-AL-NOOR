import { useCallback, useEffect, useState } from 'react';

/**
 * Generic data-fetching hook with AbortController cleanup and manual refetch.
 */
const useFetch = (fetcher, deps = [], { enabled = true } = {}) => {
  const [state, setState] = useState({
    data: null,
    loading: enabled,
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const controller = new AbortController();
    let isActive = true;

    const execute = async () => {
      await Promise.resolve();
      if (!isActive) return;

      setState((prev) =>
        prev.loading && prev.error === null
          ? prev
          : { ...prev, loading: true, error: null }
      );

      try {
        const result = await fetcher({ signal: controller.signal });
        if (isActive) {
          setState({ data: result, loading: false, error: null });
        }
      } catch (err) {
        if (isActive && !err?.isCanceled) {
          setState((prev) => ({ ...prev, loading: false, error: err }));
        }
      }
    };

    execute();

    return () => {
      isActive = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey, enabled]);

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    refetch,
  };
};

export default useFetch;
