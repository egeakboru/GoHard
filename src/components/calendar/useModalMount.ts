import { useEffect, useState } from 'react';

/**
 * Modal entry animation helper.
 * `open` true olduğunda bir sonraki frame'de `mounted` true olur (CSS transition tetikleyebilsin).
 * `open` false olduğunda anında `mounted` false olur.
 *
 * Modal shell'de:
 *   const mounted = useModalMount(open);
 *   <div className={`... transition-[transform,opacity] duration-200 ease-out-quart origin-center
 *      ${mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]'}`}>
 *
 * Backdrop için aynı `mounted` flag kullanılır:
 *   className={`... transition-opacity duration-150
 *      ${mounted ? 'opacity-100' : 'opacity-0'}`}
 *
 * Exit animation yok (pragmatik); kullanıcı kapatınca anlık unmount. Emil'in tavsiyesi:
 * "release should always be snappy", exit'in instant olması da kabul edilebilir.
 */
export function useModalMount(open: boolean): boolean {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!open) {
      setMounted(false);
      return;
    }
    // requestAnimationFrame ile bir sonraki frame'i bekle ki initial render
    // `opacity-0 scale-[0.97]` ile çıksın, sonra `opacity-100 scale-100`'e geçsin.
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, [open]);

  return mounted;
}
