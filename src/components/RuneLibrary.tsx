import { useMemo } from 'react';
import { RUNES } from '../data/runes';
import { RUNE_CATEGORIES, type DiscoveryState, type RuneCategory, type RuneId } from '../engine/types';
import { RuneCard } from './RuneCard';
import { RuneDetail } from './RuneDetail';

const CATEGORY_LABEL: Record<RuneCategory, string> = {
  element: 'ธาตุ',
  form: 'รูปร่าง',
  behavior: 'พฤติกรรม',
  property: 'คุณสมบัติ',
  special: 'พิเศษ',
};

const CATEGORY_TONE: Record<RuneCategory, string> = {
  element: '#ff9a4d',
  form: '#6fd0ff',
  behavior: '#c78bff',
  property: '#7ee0a1',
  special: '#ff8fb1',
};

export type LibraryFilter = 'all' | RuneCategory;

interface RuneLibraryProps {
  unlocked: readonly RuneId[];
  discovery: DiscoveryState;
  query: string;
  onQueryChange: (value: string) => void;
  category: LibraryFilter;
  onCategoryChange: (value: LibraryFilter) => void;
  selectedRuneId: RuneId | null;
  onSelectRune: (runeId: RuneId | null) => void;
  onAddRune: (runeId: RuneId) => void;
  canAdd: boolean;
  slots: readonly RuneId[];
}

export function RuneLibrary({
  unlocked,
  discovery,
  query,
  onQueryChange,
  category,
  onCategoryChange,
  selectedRuneId,
  onSelectRune,
  onAddRune,
  canAdd,
  slots,
}: RuneLibraryProps): React.ReactElement {
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return RUNES.filter((rune) => {
      if (category !== 'all' && rune.category !== category) return false;
      if (needle.length === 0) return true;
      return (
        rune.nameTH.toLowerCase().includes(needle) ||
        rune.nameEN.toLowerCase().includes(needle) ||
        rune.summaryTH.toLowerCase().includes(needle) ||
        rune.tags.some((tag) => tag.toLowerCase().includes(needle))
      );
    });
  }, [query, category]);

  const grouped = useMemo(() => {
    const groups: { category: RuneCategory; runes: typeof RUNES }[] = [];
    for (const cat of RUNE_CATEGORIES) {
      const runes = filtered.filter((rune) => rune.category === cat);
      if (runes.length > 0) groups.push({ category: cat, runes });
    }
    return groups;
  }, [filtered]);

  const unlockedCount = unlocked.length;

  return (
    <div className="library">
      <header className="library__head">
        <div className="library__title-row">
          <h2 className="library__title">คลังรูน</h2>
          <span className="library__counter" title="รูนที่ปลดล็อกแล้ว">
            {unlockedCount}/{RUNES.length}
          </span>
        </div>
        <div className="search">
          <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M15.4 15.4 L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            className="search__input"
            type="search"
            value={query}
            placeholder="ค้นหารูน เช่น เพลิง, ระเบิด, เร็ว"
            onChange={(event) => onQueryChange(event.target.value)}
            aria-label="ค้นหารูน"
          />
          {query.length > 0 && (
            <button
              type="button"
              className="search__clear"
              onClick={() => onQueryChange('')}
              aria-label="ล้างคำค้น"
            >
              ×
            </button>
          )}
        </div>
        <div className="chips" role="tablist" aria-label="หมวดรูน">
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            className={`chip ${category === 'all' ? 'is-active' : ''}`}
            onClick={() => onCategoryChange('all')}
          >
            ทั้งหมด
          </button>
          {RUNE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              className={`chip chip--${cat} ${category === cat ? 'is-active' : ''}`}
              style={{ ['--chip-tone' as string]: CATEGORY_TONE[cat] }}
              onClick={() => onCategoryChange(cat)}
            >
              {CATEGORY_LABEL[cat]}
            </button>
          ))}
        </div>
      </header>

      <div className="library__scroll">
        {grouped.length === 0 && (
          <div className="empty">
            <p className="empty__title">ไม่พบรูนที่ตรงกับ “{query}”</p>
            <p className="empty__hint">ลองคำอื่น เช่น เพลิง ลม วง หรือเลือกหมวดใหม่</p>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onQueryChange('')}>
              ล้างคำค้น
            </button>
          </div>
        )}

        {grouped.map((group) => (
          <section key={group.category} className="library__group">
            <h3 className={`library__group-title library__group-title--${group.category}`}>
              <span className="dot" style={{ background: CATEGORY_TONE[group.category] }} />
              {CATEGORY_LABEL[group.category]}
              <span className="library__group-count">{group.runes.length}</span>
            </h3>
            <div className="rune-grid">
              {group.runes.map((rune) => (
                <RuneCard
                  key={rune.id}
                  runeId={rune.id}
                  unlocked={unlocked.includes(rune.id)}
                  discovery={discovery}
                  selected={selectedRuneId === rune.id}
                  inSlot={slots.includes(rune.id)}
                  canAdd={canAdd}
                  onSelect={() => onSelectRune(rune.id)}
                  onAdd={() => onAddRune(rune.id)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <RuneDetail
        runeId={selectedRuneId}
        discovery={discovery}
        unlocked={selectedRuneId ? unlocked.includes(selectedRuneId) : false}
        inSlots={selectedRuneId ? slots.includes(selectedRuneId) : false}
        canAdd={canAdd}
        onAdd={() => selectedRuneId && onAddRune(selectedRuneId)}
        onClose={() => onSelectRune(null)}
      />
    </div>
  );
}
