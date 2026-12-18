import { RuneGlyph } from '../art/glyphs';
import { getRune } from '../data/runes';
import type { RuneId } from '../engine/types';
import { triggerProgress, isTriggerMet, shortTriggerLabel } from '../engine/discovery';
import type { DiscoveryState } from '../engine/types';

const CATEGORY_LABEL: Record<string, string> = {
  element: 'ธาตุ',
  form: 'รูปร่าง',
  behavior: 'พฤติกรรม',
  property: 'คุณสมบัติ',
  special: 'พิเศษ',
};

interface RuneCardProps {
  runeId: RuneId;
  unlocked: boolean;
  discovery: DiscoveryState;
  selected: boolean;
  inSlot: boolean;
  canAdd: boolean;
  onSelect: () => void;
  onAdd: () => void;
}

export function RuneCard({
  runeId,
  unlocked,
  discovery,
  selected,
  inSlot,
  canAdd,
  onSelect,
  onAdd,
}: RuneCardProps): React.ReactElement {
  const rune = getRune(runeId);
  if (!rune) return <div className="rune-card rune-card--missing" />;

  const progress = triggerProgress(discovery, rune.unlock);
  const met = isTriggerMet(discovery, rune.unlock);

  return (
    <div
      className={`rune-card rune-card--${rune.category} ${selected ? 'is-selected' : ''} ${
        unlocked ? '' : 'is-locked'
      } ${inSlot ? 'is-in-slot' : ''}`}
      data-rune={rune.id}
      draggable={unlocked}
      onDragStart={(event) => {
        if (!unlocked) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.setData('application/x-spellsmith-rune', rune.id);
        event.dataTransfer.setData('text/plain', rune.id);
        event.dataTransfer.effectAllowed = 'copy';
      }}
      onDragEnd={() => undefined}
    >
      <button
        type="button"
        className="rune-card__body"
        onClick={onSelect}
        aria-pressed={selected}
      >
        <span className="rune-card__glyph" aria-hidden="true">
          <RuneGlyph glyph={rune.glyph} size={44} color="currentColor" accent="#ffe9b0" />
        </span>
        <span className="rune-card__text">
          <span className="rune-card__name">{rune.nameTH}</span>
          {unlocked ? (
            <span className="rune-card__cat">{CATEGORY_LABEL[rune.category]}</span>
          ) : (
            <span className="rune-card__cat rune-card__cat--locked" title={rune.hintTH}>
              {met ? 'พร้อมปลดล็อก' : shortTriggerLabel(rune.unlock)}
            </span>
          )}
        </span>
        {!unlocked && (
          <span className="rune-card__lock" title={`ปลดล็อก: ${rune.hintTH}`}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path
                d="M7 10V8a5 5 0 0 1 10 0v2"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <rect x="4.5" y="10" width="15" height="10" rx="2.5" fill="currentColor" opacity="0.9" />
            </svg>
          </span>
        )}
        {inSlot && <span className="rune-card__in-slot">บนโต๊ะ</span>}
        <span className="sr-only">{rune.summaryTH}</span>
      </button>

      {unlocked ? (
        <button
          type="button"
          className="rune-card__add"
          onClick={onAdd}
          disabled={!canAdd}
          title={canAdd ? `ใส่ ${rune.nameTH} ลงช่องถัดไป` : 'ช่องรูนเต็มแล้ว'}
          aria-label={`ใส่ ${rune.nameTH} ลงช่อง`}
        >
          +
        </button>
      ) : (
        <div className="rune-card__progress" aria-hidden="true">
          <span
            style={{
              width: `${Math.min(100, Math.round((progress.current / Math.max(1, progress.target)) * 100))}%`,
            }}
          />
        </div>
      )}
    </div>
  );
}
