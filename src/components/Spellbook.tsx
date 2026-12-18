import { useState } from 'react';
import { RuneGlyph } from '../art/glyphs';
import { getRune } from '../data/runes';
import { ARCHETYPES } from '../data/archetypes';
import type { SpellbookEntry } from '../state/types';

interface SpellbookProps {
  open: boolean;
  entries: readonly SpellbookEntry[];
  onClose: () => void;
  onLoad: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onShare: (entry: SpellbookEntry) => void;
}

export function Spellbook({
  open,
  entries,
  onClose,
  onLoad,
  onRename,
  onDelete,
  onShare,
}: SpellbookProps): React.ReactElement | null {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  if (!open) return null;

  const commitRename = (id: string) => {
    onRename(id, draft);
    setEditingId(null);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="spellbook-title">
      <div className="modal__scrim" onClick={onClose} />
      <div className="modal__panel modal__panel--book">
        <header className="modal__head">
          <div>
            <h2 id="spellbook-title" className="modal__title">
              สมุดเวท
            </h2>
            <p className="modal__sub">คาถาที่คุณหล่อไว้ · เก็บในเบราว์เซอร์นี้เท่านั้น</p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="ปิดสมุดเวท">
            ×
          </button>
        </header>

        {entries.length === 0 ? (
          <div className="empty empty--book">
            <p className="empty__title">สมุดเวทยังว่างอยู่</p>
            <p className="empty__hint">
              ร่ายคาถาที่ถูกใจ แล้วกด “บันทึกลงสมุดเวท” — คาถาจะถูกเก็บไว้ในเบราว์เซอร์นี้เท่านั้น
            </p>
          </div>
        ) : (
          <ul className="book-list">
            {entries.map((entry) => {
              const isEditing = editingId === entry.id;
              return (
                <li key={entry.id} className="book-entry">
                  <div className="book-entry__main">
                    <div className="book-entry__glyphs" aria-hidden="true">
                      {entry.runes.map((runeId, index) => {
                        const rune = getRune(runeId);
                        return (
                          <span key={`${entry.id}-${runeId}-${index}`} className={`book-entry__glyph book-entry__glyph--${rune?.category ?? 'element'}`}>
                            <RuneGlyph glyph={rune?.glyph ?? 'orb'} size={26} color="currentColor" accent="#ffe9b0" detail={0.6} />
                          </span>
                        );
                      })}
                    </div>

                    <div className="book-entry__info">
                      {isEditing ? (
                        <div className="book-entry__rename">
                          <input
                            className="input"
                            value={draft}
                            maxLength={60}
                            autoFocus
                            onChange={(event) => setDraft(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') commitRename(entry.id);
                              if (event.key === 'Escape') setEditingId(null);
                            }}
                            aria-label="ชื่อคาถาใหม่"
                          />
                          <button type="button" className="btn btn--primary btn--tiny" onClick={() => commitRename(entry.id)}>
                            บันทึกชื่อ
                          </button>
                        </div>
                      ) : (
                        <p className="book-entry__name">{entry.name}</p>
                      )}
                      <p className="book-entry__meta">
                        {ARCHETYPES[entry.snapshot.archetype]?.nameTH ?? entry.snapshot.archetype} ·{' '}
                        {entry.runes.map((rune) => getRune(rune)?.nameTH ?? rune).join(' → ')}
                      </p>
                      <p className="book-entry__stats">
                        พลัง {entry.snapshot.stats.power} · รัศมี {entry.snapshot.stats.radius} · เสถียร{' '}
                        {entry.snapshot.stats.stability}
                      </p>
                    </div>
                  </div>

                  <div className="book-entry__actions">
                    <button type="button" className="btn btn--tiny btn--ghost" onClick={() => onLoad(entry.id)}>
                      โหลด
                    </button>
                    <button
                      type="button"
                      className="btn btn--tiny btn--ghost"
                      onClick={() => {
                        setEditingId(entry.id);
                        setDraft(entry.name);
                      }}
                    >
                      เปลี่ยนชื่อ
                    </button>
                    <button type="button" className="btn btn--tiny btn--ghost" onClick={() => onShare(entry)}>
                      แชร์
                    </button>
                    {confirmDelete === entry.id ? (
                      <span className="book-entry__confirm">
                        ลบแน่ใจ?
                        <button
                          type="button"
                          className="btn btn--tiny btn--danger"
                          onClick={() => {
                            onDelete(entry.id);
                            setConfirmDelete(null);
                          }}
                        >
                          ลบ
                        </button>
                        <button type="button" className="btn btn--tiny btn--ghost" onClick={() => setConfirmDelete(null)}>
                          ยกเลิก
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--tiny btn--ghost"
                        onClick={() => setConfirmDelete(entry.id)}
                      >
                        ลบ
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <footer className="modal__foot modal__foot--note">
          <p className="modal__note">
            เก็บไว้ใน localStorage ของเบราว์เซอร์นี้ · ถ้าล้างข้อมูลเว็บหรือใช้โหมดไม่ระบุตัวตน คาถาที่บันทึกไว้อาจหาย
          </p>
        </footer>
      </div>
    </div>
  );
}
