import { useEffect, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { DefeatSummaryLine } from './DefeatReportView';
import { ATTEMPT_COUNTDOWN_MS, CANCEL_GRACE_MS, getRetreat, getRetreatNoteText } from './retreatRule';

/** The bit less keeps a rounding error from showing one second too many */
const getSecondsLeft = (at: number | null) =>
  at === null ? 0 : Math.max(0, Math.ceil((at - performance.now()) / 1000 - 0.001));

/** Real seconds, whatever the game speed. The simulation acts on the same timestamp; this only shows it */
function useSecondsLeft(at: number | null): number {
  const [seconds, setSeconds] = useState(() => getSecondsLeft(at));
  useEffect(() => {
    setSeconds(getSecondsLeft(at));
    if (at === null) return;
    const timer = window.setInterval(() => setSeconds(getSecondsLeft(at)), 200);
    return () => window.clearInterval(timer);
  }, [at]);
  return seconds;
}

function useRetreatStage(): number {
  return useGameStore((s) => getRetreat(s).stage);
}

/** Falling while farming needs no decision: this says so and goes away by itself. It floats, so an open panel never moves under the finger */
export function FarmRetreatNotice() {
  const isPanelOpen = useGameStore((s) => s.activeTab !== null);
  const stage = useGameStore((s) => s.stage);
  const target = useRetreatStage();
  const seconds = useSecondsLeft(useGameStore((s) => s.autoRetreatAt));
  return (
    <div className={`farm-retreat-notice ${isPanelOpen ? 'is-panel-open' : ''}`} role="status">
      <strong>☠️ 在第 {stage} 關農怪時倒下</strong>
      <span>
        {seconds} 秒後{target === stage ? '在原關繼續農怪' : `自動退到第 ${target} 關農怪`}
      </span>
      {!isPanelOpen && <DefeatSummaryLine />}
    </div>
  );
}

/** `click` alone is what some assistive tools send */
const CANCEL_EVENTS = ['pointerdown', 'keydown', 'wheel', 'click'] as const;

/** Any input stops the countdown, except what still belongs to the fight: the first moment, and the rest of a press begun in it */
function createCancelInput(at: number, cancel: () => void) {
  const fellAt = at - ATTEMPT_COUNTDOWN_MS;
  let isEarlyPress = false;
  return (event: Event) => {
    const elapsed = performance.now() - fellAt;
    if (elapsed < CANCEL_GRACE_MS) {
      isEarlyPress = event.type === 'pointerdown' || event.type === 'keydown';
      return;
    }
    if (event.type === 'keydown' && (event as KeyboardEvent).repeat) return;
    if (event.type === 'click' && isEarlyPress && elapsed < CANCEL_GRACE_MS * 2) return;
    cancel();
  };
}

/** On the defeat screen of a lost attempt. Always the same height: the tap that stops it may be aimed at a button below */
export function AttemptCountdown() {
  const at = useGameStore((s) => s.autoRetreatAt);
  const target = useRetreatStage();
  const isFarmTarget = useGameStore((s) => getRetreat(s).isFarmingFallback);
  const isHome = useGameStore((s) => s.retreatMemory.homeStage !== null);
  const cancelAutoRetreat = useGameStore((s) => s.cancelAutoRetreat);
  const seconds = useSecondsLeft(at);
  const isRunning = at !== null;

  useEffect(() => {
    if (at === null) return;
    const onInput = createCancelInput(at, cancelAutoRetreat);
    for (const type of CANCEL_EVENTS) window.addEventListener(type, onInput, { capture: true, passive: true });
    return () => {
      for (const type of CANCEL_EVENTS) window.removeEventListener(type, onInput, { capture: true });
    };
  }, [at, cancelAutoRetreat]);

  return (
    <div className={`defeat-countdown ${isRunning ? '' : 'is-stopped'}`} role="status">
      {isRunning ? (
        <>
          <strong>
            ⏳ {seconds} 秒後自動{isFarmTarget ? `${isHome ? '回' : '去'}第 ${target} 關農怪` : `重新挑戰第 ${target} 關`}
          </strong>
          <span>點畫面任何地方或按任意鍵就停止</span>
        </>
      ) : (
        <>
          <strong>⏸️ 不會自動離開，慢慢看</strong>
          <span>準備好再選下面的按鈕</span>
        </>
      )}
    </div>
  );
}

/** Stays until dismissed, or until the player picks a stage: for whoever comes back later */
export function RetreatNoteBar() {
  const note = useGameStore((s) => s.retreatNote);
  const isFarming = useGameStore((s) => s.isFarmingFallback);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const dismissRetreatNote = useGameStore((s) => s.dismissRetreatNote);
  if (!note || combatPhase === 'defeated') return null;
  return (
    <div className="retreat-note glass-panel" role="status">
      <span className="retreat-note-text">
        🏕️ {getRetreatNoteText(note)}。{isFarming && '想回去就按紅色「挑戰」。'}
      </span>
      <button type="button" className="hud-btn retreat-note-close" aria-label="關閉這則說明" onClick={dismissRetreatNote}>
        ✕
      </button>
    </div>
  );
}
