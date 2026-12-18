import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { castSpell } from '../engine/engine';
import { newlyUnlocked, recordCast, recordSavedSpells } from '../engine/discovery';
import { initialStatuses, resolveTarget, type TargetResolution } from '../engine/resolve';
import { getRune } from '../data/runes';
import { TARGET_BY_ID } from '../data/targets';
import { MAX_RUNES, type DiscoveryState, type RuneId, type SpellResult, type SpellSuccess, type TargetId, type TargetStatus } from '../engine/types';
import { createId } from '../lib/ids';
import { loadState, saveState } from './storage';
import type { AppSettings, PersistedState, SpellbookEntry } from './types';

export interface ToastMessage {
  id: string;
  tone: 'good' | 'bad' | 'info';
  title: string;
  detail?: string;
}

export interface CastOutcome {
  result: SpellResult;
  resolution: TargetResolution | null;
  unlockedNow: RuneId[];
}

export interface GameApi {
  /* workbench */
  slots: readonly RuneId[];
  addRune(id: RuneId, atIndex?: number): void;
  removeRune(index: number): void;
  moveRune(from: number, to: number): void;
  clearSlots(): void;
  loadRunes(runes: readonly RuneId[]): void;
  canAddMore: boolean;

  /* result */
  result: SpellResult | null;
  cast(): CastOutcome;
  castCount: number;
  clearResult(): void;
  lastOutcome: CastOutcome | null;

  /* target */
  targetId: TargetId;
  setTarget(id: TargetId): void;
  targetStatuses: readonly TargetStatus[];
  resetTarget(): void;

  /* collection */
  unlocked: readonly RuneId[];
  discovery: DiscoveryState;
  spellbook: readonly SpellbookEntry[];
  saveCurrent(name: string): SpellbookEntry | null;
  renameSpell(id: string, name: string): void;
  deleteSpell(id: string): void;
  loadSpell(id: string): void;

  /* settings */
  settings: AppSettings;
  updateSettings(patch: Partial<AppSettings>): void;
  reducedMotion: boolean;

  /* ui */
  toasts: ToastMessage[];
  pushToast(toast: Omit<ToastMessage, 'id'>): void;
  dismissToast(id: string): void;
  storageError: string | null;
  storageRecovered: boolean;
}

const SAVE_DEBOUNCE_MS = 350;

export function useGame(): GameApi {
  const [boot] = useState(() => loadState());
  const [persisted, setPersisted] = useState<PersistedState>(boot.state);
  const [slots, setSlots] = useState<RuneId[]>([]);
  const [result, setResult] = useState<SpellResult | null>(null);
  const [lastOutcome, setLastOutcome] = useState<CastOutcome | null>(null);
  const [castCount, setCastCount] = useState(0);
  const [targetId, setTargetIdState] = useState<TargetId>(
    (persisted.settings.targetId as TargetId) in TARGET_BY_ID
      ? (persisted.settings.targetId as TargetId)
      : 'training_dummy',
  );
  const [targetStatuses, setTargetStatuses] = useState<TargetStatus[]>(() =>
    initialStatuses(
      (persisted.settings.targetId as TargetId) in TARGET_BY_ID
        ? (persisted.settings.targetId as TargetId)
        : 'training_dummy',
    ),
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const persistedRef = useRef(persisted);
  persistedRef.current = persisted;

  /* ---------------- persistence ---------------- */
  useEffect(() => {
    const handle = window.setTimeout(() => {
      const outcome = saveState(persisted);
      setSaveError(outcome.ok ? null : outcome.error);
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [persisted]);

  /* ---------------- toasts ---------------- */
  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = createId();
    setToasts((current) => [...current.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id));
    }, 4600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  /* ---------------- reduced motion ---------------- */
  const [systemReduced, setSystemReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const listener = (event: MediaQueryListEvent) => setSystemReduced(event.matches);
    query.addEventListener?.('change', listener);
    return () => query.removeEventListener?.('change', listener);
  }, []);

  const reducedMotion =
    persisted.settings.motion === 'on'
      ? true
      : persisted.settings.motion === 'off'
        ? false
        : systemReduced;

  /* ---------------- slots ---------------- */
  const addRune = useCallback(
    (id: RuneId, atIndex?: number) => {
      setSlots((current) => {
        if (current.length >= MAX_RUNES) {
          pushToast({
            tone: 'info',
            title: 'ช่องรูนเต็มแล้ว',
            detail: `วางได้สูงสุด ${MAX_RUNES} ช่อง — เอารูนออกก่อนเพื่อเปลี่ยนสูตร`,
          });
          return current;
        }
        const next = [...current];
        const index = atIndex === undefined ? next.length : Math.min(Math.max(0, atIndex), next.length);
        next.splice(index, 0, id);
        return next;
      });
    },
    [pushToast],
  );

  const removeRune = useCallback((index: number) => {
    setSlots((current) => current.filter((_, i) => i !== index));
  }, []);

  const moveRune = useCallback((from: number, to: number) => {
    setSlots((current) => {
      if (from === to || from < 0 || to < 0 || from >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      if (moved === undefined) return current;
      next.splice(Math.min(to, next.length), 0, moved);
      return next;
    });
  }, []);

  const clearSlots = useCallback(() => {
    setSlots([]);
  }, []);

  const loadRunes = useCallback((runes: readonly RuneId[]) => {
    setSlots(runes.slice(0, MAX_RUNES));
  }, []);

  /* ---------------- target ---------------- */
  const setTarget = useCallback((id: TargetId) => {
    setTargetIdState(id);
    setTargetStatuses(initialStatuses(id));
    setPersisted((state) => ({ ...state, settings: { ...state.settings, targetId: id } }));
  }, []);

  const resetTarget = useCallback(() => {
    setTargetStatuses(initialStatuses(targetId));
    pushToast({ tone: 'info', title: 'คืนสภาพเป้าแล้ว', detail: 'สูตรบนโต๊ะและสมุดเวทยังอยู่ครบ' });
  }, [targetId, pushToast]);

  /* ---------------- cast ---------------- */
  const cast = useCallback((): CastOutcome => {
    const current = persistedRef.current;
    const outcome = castSpell(slots, { unlocked: current.unlocked });
    setResult(outcome);
    setCastCount((n) => n + 1);

    let resolution: TargetResolution | null = null;
    let unlockedNow: RuneId[] = [];

    if (outcome.ok) {
      resolution = resolveTarget(outcome, targetId, targetStatuses);
      setTargetStatuses(resolution.statuses);

      const nextDiscovery = recordCast(
        current.discovery,
        outcome as SpellSuccess,
        resolution.statuses,
        slots.length,
      );
      const fresh = newlyUnlocked(nextDiscovery, current.unlocked);
      unlockedNow = fresh;

      setPersisted((state) => ({
        ...state,
        discovery: nextDiscovery,
        unlocked: [...state.unlocked, ...fresh],
      }));

      if (fresh.length > 0) {
        for (const runeId of fresh) {
          const rune = getRune(runeId);
          pushToast({
            tone: 'good',
            title: `ปลดล็อกรูนใหม่: ${rune?.nameTH ?? runeId}`,
            detail: rune?.summaryTH,
          });
        }
      }
    }

    const finalOutcome: CastOutcome = { result: outcome, resolution, unlockedNow };
    setLastOutcome(finalOutcome);
    return finalOutcome;
  }, [slots, targetId, targetStatuses, pushToast]);

  const clearResult = useCallback(() => {
    setResult(null);
    setLastOutcome(null);
  }, []);

  /* ---------------- spellbook ---------------- */
  const saveCurrent = useCallback(
    (name: string): SpellbookEntry | null => {
      if (!result || !result.ok) {
        pushToast({ tone: 'bad', title: 'ยังบันทึกไม่ได้', detail: 'ต้องร่ายคาถาที่สำเร็จจริงก่อน' });
        return null;
      }
      const trimmed = name.trim().slice(0, 60);
      const finalName = trimmed.length > 0 ? trimmed : result.nameTH;
      const spell = result;
      const entry: SpellbookEntry = {
        id: createId(),
        name: finalName,
        runes: [...slots],
        seed: spell.seed,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        snapshot: {
          nameTH: spell.nameTH,
          archetype: spell.archetype,
          element: spell.element,
          form: spell.form,
          stats: spell.stats,
          statuses: [...spell.statuses],
          tags: [...spell.tags],
        },
      };
      setPersisted((state) => {
        const spellbook = [entry, ...state.spellbook].slice(0, 120);
        return {
          ...state,
          spellbook,
          discovery: recordSavedSpells(state.discovery, spellbook.length),
        };
      });
      return entry;
    },
    [result, slots],
  );

  const renameSpell = useCallback((id: string, name: string) => {
    const trimmed = name.trim().slice(0, 60);
    if (trimmed.length === 0) return;
    setPersisted((state) => ({
      ...state,
      spellbook: state.spellbook.map((entry) =>
        entry.id === id ? { ...entry, name: trimmed, updatedAt: Date.now() } : entry,
      ),
    }));
  }, []);

  const deleteSpell = useCallback(
    (id: string) => {
      setPersisted((state) => {
        const spellbook = state.spellbook.filter((entry) => entry.id !== id);
        return {
          ...state,
          spellbook,
          discovery: recordSavedSpells(state.discovery, spellbook.length),
        };
      });
      pushToast({ tone: 'info', title: 'ลบคาถาออกจากสมุดเวทแล้ว' });
    },
    [pushToast],
  );

  const loadSpell = useCallback(
    (id: string) => {
      const entry = persistedRef.current.spellbook.find((item) => item.id === id);
      if (!entry) return;
      setSlots([...entry.runes]);
      pushToast({
        tone: 'info',
        title: `โหลด "${entry.name}" ขึ้นโต๊ะเวทแล้ว`,
        detail: 'ตรวจสูตรแล้วกดร่ายเพื่อทดลองอีกครั้ง',
      });
    },
    [pushToast],
  );

  /* ---------------- settings ---------------- */
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setPersisted((state) => ({ ...state, settings: { ...state.settings, ...patch } }));
  }, []);

  const canAddMore = slots.length < MAX_RUNES;

  return useMemo<GameApi>(
    () => ({
      slots,
      addRune,
      removeRune,
      moveRune,
      clearSlots,
      loadRunes,
      canAddMore,
      result,
      cast,
      castCount,
      clearResult,
      lastOutcome,
      targetId,
      setTarget,
      targetStatuses,
      resetTarget,
      unlocked: persisted.unlocked,
      discovery: persisted.discovery,
      spellbook: persisted.spellbook,
      saveCurrent,
      renameSpell,
      deleteSpell,
      loadSpell,
      settings: persisted.settings,
      updateSettings,
      reducedMotion,
      toasts,
      pushToast,
      dismissToast,
      storageError: saveError,
      storageRecovered: boot.recovered,
    }),
    [
      slots,
      addRune,
      removeRune,
      moveRune,
      clearSlots,
      loadRunes,
      canAddMore,
      result,
      cast,
      castCount,
      clearResult,
      lastOutcome,
      targetId,
      setTarget,
      targetStatuses,
      resetTarget,
      persisted.unlocked,
      persisted.discovery,
      persisted.spellbook,
      saveCurrent,
      renameSpell,
      deleteSpell,
      loadSpell,
      persisted.settings,
      updateSettings,
      reducedMotion,
      toasts,
      pushToast,
      dismissToast,
      saveError,
      boot.recovered,
    ],
  );
}
