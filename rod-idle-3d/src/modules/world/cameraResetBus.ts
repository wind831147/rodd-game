type Listener = () => void;

const resetListeners = new Set<Listener>();

export function requestCameraReset(): void {
  for (const fn of resetListeners) fn();
}

export function subscribeCameraReset(fn: Listener): () => void {
  resetListeners.add(fn);
  return () => {
    resetListeners.delete(fn);
  };
}
