import { useEffect, useState } from 'react';

/**
 * Debounce a rapidly changing value (e.g., search input) by `delay` ms.
 */
const useDebounce = (value, delay = 400) => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
};

export default useDebounce;
