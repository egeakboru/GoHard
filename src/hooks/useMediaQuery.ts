import { useEffect, useState } from 'react';

/**
 * CSS media query'sini React state'i olarak izler.
 * Örn. useMediaQuery('(max-width: 639px)') → mobilde true.
 * İlk render'da doğru değeri verir (client-only SPA).
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false,
  );

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}
