import { useRenderStyle, type RenderStyle } from '../../shared/renderStyle';

const STYLES: { value: RenderStyle; label: string }[] = [
  { value: '3d', label: '3D' },
  { value: 'hd2d', label: 'HD-2D' },
];

/** Switches the look at once; the fight goes on, so the menu stays open for comparing */
export function RenderStyleRow() {
  const style = useRenderStyle((s) => s.style);
  const loadFailed = useRenderStyle((s) => s.loadFailed);
  const setStyle = useRenderStyle((s) => s.setStyle);

  return (
    <div className="render-style-row" role="group" aria-label="畫面風格">
      <span className="render-style-label">🎨 畫面風格</span>
      <div className="render-style-options">
        {STYLES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`hud-btn ${style === value ? 'hud-btn-gold' : ''}`}
            aria-pressed={style === value}
            onClick={() => setStyle(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {loadFailed && (
        <span className="render-style-error" role="status">
          HD-2D 下載失敗，請檢查網路後重新整理頁面
        </span>
      )}
    </div>
  );
}
