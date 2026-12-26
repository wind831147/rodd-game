import { useEffect, useRef } from 'react';

const layers: { close: () => void }[] = [];

function handleKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.repeat) return;
  layers[layers.length - 1]?.close();
}

/** Esc closes one layer at a time, the one opened last. Every overlay that can be closed uses this */
export function useEscLayer(isOpen: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const layer = { close: () => closeRef.current() };
    if (layers.length === 0) window.addEventListener('keydown', handleKeyDown);
    layers.push(layer);
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      if (layers.length === 0) window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);
}
