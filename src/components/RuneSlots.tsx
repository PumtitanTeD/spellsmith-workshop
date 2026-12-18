import { useState } from 'react';
import { RuneGlyph } from '../art/glyphs';
import { getRune } from '../data/runes';
import { ROLE_LABEL_TH } from '../engine/tables';
import { MAX_RUNES, type RuneCategory, type RuneId } from '../engine/types';

const CATEGORY_LABEL: Record<RuneCategory, string> = {
  element: 'ธาตุ',
  form: 'รูปร่าง',
  behavior: 'พฤติกรรม',
  property: 'คุณสมบัติ',
  special: 'พิเศษ',
};

interface RuneSlotsProps {
  slots: readonly RuneId[];
  onDropRune: (runeId: RuneId, atIndex: number) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
  onSelectRune: (runeId: RuneId) => void;
}

export function RuneSlots({
  slots,
  onDropRune,
  onMove,
  onRemove,
  onClear,
  onSelectRune,
}: RuneSlotsProps): React.ReactElement {
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<number | null>(null);

  const handleDrop = (event: React.DragEvent<HTMLDivElement>, index: number) => {
    event.preventDefault();
    setDragOver(null);
    const runeId = event.dataTransfer.getData('application/x-spellsmith-rune');
    if (runeId) {
      onDropRune(runeId as RuneId, index);
    } else if (draggingSlot !== null) {
      onMove(draggingSlot, index);
    }
    setDraggingSlot(null);
  };

  return (
    <section className="slots" aria-label="ช่องรูนบนโต๊ะเวท">
      <header className="slots__head">
        <h2 className="slots__title">
          รูนบนโต๊ะเวท
          <span className="slots__count">
            {slots.length}/{MAX_RUNES}
          </span>
        </h2>
        <div className="slots__hint-row">
          <span className="slots__order-hint">ลำดับช่องมีผลกับคาถา — ห้ามสลับเองโดยไม่ตั้งใจ</span>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={onClear}
            disabled={slots.length === 0}
          >
            ล้างช่อง
          </button>
        </div>
      </header>

      <div className="slots__row">
        {Array.from({ length: MAX_RUNES }).map((_, index) => {
          const runeId = slots[index];
          const rune = runeId ? getRune(runeId) : undefined;
          const isOver = dragOver === index;
          const role = ROLE_LABEL_TH[index] ?? 'ช่องพิเศษ';

          if (!runeId || !rune) {
            return (
              <div
                key={`slot-${index}`}
                className={`slot slot--empty ${isOver ? 'is-over' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'copy';
                  setDragOver(index);
                }}
                onDragLeave={() => setDragOver((current) => (current === index ? null : current))}
                onDrop={(event) => handleDrop(event, index)}
                aria-label={`ช่องที่ ${index + 1} (${role}) ว่างอยู่`}
              >
                <span className="slot__role">{role}</span>
                <span className="slot__plus" aria-hidden="true">
                  +
                </span>
                <span className="slot__empty-text">ลากรูนมาวาง</span>
              </div>
            );
          }

          return (
            <div
              key={`slot-${index}`}
              className={`slot slot--filled slot--${rune.category} ${isOver ? 'is-over' : ''} ${
                draggingSlot === index ? 'is-dragging' : ''
              }`}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData('application/x-spellsmith-slot', String(index));
                event.dataTransfer.effectAllowed = 'move';
                setDraggingSlot(index);
              }}
              onDragEnd={() => {
                setDraggingSlot(null);
                setDragOver(null);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                setDragOver(index);
              }}
              onDragLeave={() => setDragOver((current) => (current === index ? null : current))}
              onDrop={(event) => handleDrop(event, index)}
            >
              <span className="slot__role">{role}</span>
              <button
                type="button"
                className="slot__glyph"
                onClick={() => onSelectRune(rune.id)}
                title={`ดูรายละเอียด ${rune.nameTH}`}
                aria-label={`ดูรายละเอียด ${rune.nameTH}`}
              >
                <RuneGlyph glyph={rune.glyph} size={52} color="currentColor" accent="#ffe9b0" />
              </button>
              <span className="slot__name">{rune.nameTH}</span>
              <span className="slot__cat">{CATEGORY_LABEL[rune.category]}</span>
              <button
                type="button"
                className="slot__remove"
                onClick={() => onRemove(index)}
                aria-label={`เอา ${rune.nameTH} ออกจากช่องที่ ${index + 1}`}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      <p className="slots__recommend">
        โครงสร้างที่แนะนำ: <strong>ธาตุ → รูปร่าง → พฤติกรรม</strong> แต่คุณวางรูนหมวดใดในช่องใดก็ได้
      </p>
    </section>
  );
}
