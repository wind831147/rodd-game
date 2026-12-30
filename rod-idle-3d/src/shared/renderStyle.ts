import { create } from 'zustand';

/** `3d` is the original look, `hd2d` the pixel-sprite trial */
export type RenderStyle = '3d' | 'hd2d';

/** Apart from the save on purpose: a display choice must not travel with save codes */
const STORAGE_KEY = 'rod-idle-3d-render-style';

function parseStyle(value: string | null | undefined): RenderStyle | null {
  return value === '3d' || value === 'hd2d' ? value : null;
}

/** `?style=` wins over the last choice. Private windows may refuse localStorage */
function readInitialStyle(): RenderStyle {
  if (typeof window === 'undefined') return '3d';
  const fromUrl = parseStyle(new URLSearchParams(window.location?.search ?? '').get('style'));
  if (fromUrl) return fromUrl;
  try {
    return parseStyle(window.localStorage.getItem(STORAGE_KEY)) ?? '3d';
  } catch {
    return '3d';
  }
}

interface RenderStyleState {
  style: RenderStyle;
  /** The HD-2D files could not be downloaded, so the game stayed in 3D */
  loadFailed: boolean;
  setStyle: (style: RenderStyle) => void;
  reportLoadFailure: () => void;
}

export const useRenderStyle = create<RenderStyleState>((set) => ({
  style: readInitialStyle(),
  loadFailed: false,
  setStyle: (style) => {
    set({ style, loadFailed: false });
    try {
      window.localStorage.setItem(STORAGE_KEY, style);
    } catch {
      // The choice still holds until the page is closed
    }
  },
  // The saved choice stays, so the next visit tries again
  reportLoadFailure: () => set({ style: '3d', loadFailed: true }),
}));
