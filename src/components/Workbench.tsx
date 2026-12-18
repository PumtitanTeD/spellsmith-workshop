import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createFxStage, type FxStage } from '../fx';
import type { RuneId, SpellResult, VfxProfile } from '../engine/types';
import type { GameApi } from '../state/useGame';
import { MagicCircle } from './MagicCircle';
import { RuneSlots } from './RuneSlots';
import { SpellResultPanel } from './SpellResultPanel';
import { TargetStage } from './TargetStage';

const FIZZLE_PROFILE: VfxProfile = {
  archetype: 'rupture_burst',
  element: 'earth',
  secondaryElement: null,
  palette: {
    core: '#d8cfe8',
    glow: '#7a6a9c',
    trail: '#4a3d63',
    accent: '#b6a8d6',
    ground: '#1b1430',
  },
  intensity: 0.34,
  scale: 0.28,
  velocity: 0.45,
  count: 1,
  hasTrail: false,
  hasShockwave: true,
  hasAura: false,
  hasDebris: true,
  statuses: [],
  seed: 987_654,
};

interface WorkbenchProps {
  game: GameApi;
  onSelectRune: (runeId: RuneId) => void;
  onSaveRequest: () => void;
  onShareRequest: () => void;
}

export function Workbench({
  game,
  onSelectRune,
  onSaveRequest,
  onShareRequest,
}: WorkbenchProps): React.ReactElement {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const circleRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<FxStage | null>(null);
  const [playing, setPlaying] = useState(false);

  /* ---------------- fx stage lifecycle ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const shell = shellRef.current;
    if (!canvas || !shell) return;

    const stage = createFxStage(canvas, { reducedMotion: game.reducedMotion });
    stageRef.current = stage;

    const sync = () => {
      const rect = shell.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      stage.resize(rect.width, rect.height, dpr);
    };
    sync();

    const observer = new ResizeObserver(sync);
    observer.observe(shell);

    return () => {
      observer.disconnect();
      stage.destroy();
      stageRef.current = null;
    };
  }, [game.reducedMotion]);

  const playEffect = useCallback(
    (result: SpellResult) => {
      const stage = stageRef.current;
      const shell = shellRef.current;
      if (!stage || !shell) return;

      const shellRect = shell.getBoundingClientRect();
      const circleRect = circleRef.current?.getBoundingClientRect();
      const targetRect = targetRef.current?.getBoundingClientRect();

      const from = circleRect
        ? {
            x: circleRect.left - shellRect.left + circleRect.width / 2,
            y: circleRect.top - shellRect.top + circleRect.height / 2,
          }
        : { x: shellRect.width * 0.25, y: shellRect.height * 0.5 };

      const to = targetRect
        ? {
            x: targetRect.left - shellRect.left + targetRect.width / 2,
            y: targetRect.top - shellRect.top + targetRect.height * 0.44,
          }
        : { x: shellRect.width * 0.72, y: shellRect.height * 0.5 };

      const profile = result.ok ? result.vfx : FIZZLE_PROFILE;
      setPlaying(true);
      const handle = stage.play(profile, {
        from,
        to,
        durationMs: result.ok ? 1500 : 900,
      });
      void handle.finished.finally(() => setPlaying(false));
    },
    [],
  );

  const handleCast = useCallback(() => {
    if (game.slots.length === 0) {
      game.pushToast({ tone: 'info', title: 'ยังไม่มีรูนบนโต๊ะเวท', detail: 'ลากรูนอย่างน้อยหนึ่งรูนลงช่องก่อน' });
      return;
    }
    const outcome = game.cast();
    playEffect(outcome.result);
  }, [game, playEffect]);

  /* ---------------- keyboard: Enter casts ---------------- */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.metaKey || event.ctrlKey || event.altKey) return;
      const active = document.activeElement;
      const tag = active?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      event.preventDefault();
      handleCast();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCast]);

  const currentCanonical = game.slots.length > 0 ? game.slots.join('>') : '∅';
  const dirty = useMemo(
    () => game.result !== null && game.result.canonicalId !== currentCanonical,
    [game.result, currentCanonical],
  );

  return (
    <div className={`workbench ${playing ? 'is-playing' : ''}`} ref={shellRef}>
      <canvas className="workbench__fx" ref={canvasRef} aria-hidden="true" />

      <RuneSlots
        slots={game.slots}
        onDropRune={(runeId, atIndex) => game.addRune(runeId, atIndex)}
        onMove={game.moveRune}
        onRemove={game.removeRune}
        onClear={game.clearSlots}
        onSelectRune={onSelectRune}
      />

      <div className="workbench__arena">
        <div className="workbench__circle" ref={circleRef}>
          <MagicCircle
            onCast={handleCast}
            disabled={playing}
            reducedMotion={game.reducedMotion}
            hasRunes={game.slots.length > 0}
            castKey={game.castCount}
          />
        </div>
        <TargetStage
          ref={targetRef}
          targetId={game.targetId}
          statuses={game.targetStatuses}
          resolution={game.lastOutcome?.resolution ?? null}
          reducedMotion={game.reducedMotion}
          onSelectTarget={game.setTarget}
          onReset={game.resetTarget}
        />
      </div>

      <SpellResultPanel
        result={game.result}
        onLoadRecipe={game.loadRunes}
        onSave={onSaveRequest}
        onShare={onShareRequest}
        dirty={dirty}
      />
    </div>
  );
}
