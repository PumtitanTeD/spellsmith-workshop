import { RUNES } from '../data/runes';
import type { AppSettings } from '../state/types';

interface TopBarProps {
  unlockedCount: number;
  spellCount: number;
  settings: AppSettings;
  reducedMotion: boolean;
  onOpenSpellbook: () => void;
  onOpenHelp: () => void;
  onToggleMotion: () => void;
}

export function TopBar({
  unlockedCount,
  spellCount,
  settings,
  reducedMotion,
  onOpenSpellbook,
  onOpenHelp,
  onToggleMotion,
}: TopBarProps): React.ReactElement {
  const motionLabel =
    settings.motion === 'auto' ? 'ตามระบบ' : settings.motion === 'on' ? 'ลดการเคลื่อนไหว' : 'เต็มรูปแบบ';

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <svg className="topbar__mark" viewBox="0 0 48 48" aria-hidden="true">
          <defs>
            <linearGradient id="brand-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffe9b0" />
              <stop offset="55%" stopColor="#e2b263" />
              <stop offset="100%" stopColor="#fff6d8" />
            </linearGradient>
          </defs>
          <path
            d="M24 3 L43 14 L43 34 L24 45 L5 34 L5 14 Z"
            fill="none"
            stroke="url(#brand-gold)"
            strokeWidth="1.8"
          />
          <path
            d="M24 11 L36 18 L36 30 L24 37 L12 30 L12 18 Z"
            fill="none"
            stroke="#a98bd8"
            strokeWidth="1.2"
            opacity="0.9"
          />
          <circle cx="24" cy="24" r="4.4" fill="#ffe9b0" />
          <path d="M24 4.5 V10 M24 38 V43.5 M6 14.5 L11 17.5 M37 30.5 L42 33.5" stroke="#ffe9b0" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
        <div className="topbar__titles">
          <h1 className="topbar__title">ห้องทำงานช่างเวท</h1>
          <p className="topbar__sub">Spellsmith Workshop · หมายเลข 165</p>
        </div>
      </div>

      <div className="topbar__meta">
        <span className="topbar__stat" title="รูนที่ปลดล็อกแล้ว">
          <span className="topbar__stat-label">รูน</span>
          <strong>
            {unlockedCount}
            <span className="topbar__stat-total">/{RUNES.length}</span>
          </strong>
        </span>
        <span className="topbar__stat" title="คาถาในสมุดเวท">
          <span className="topbar__stat-label">สมุดเวท</span>
          <strong>{spellCount}</strong>
        </span>
      </div>

      <nav className="topbar__actions" aria-label="เมนูหลัก">
        <button type="button" className="btn btn--ghost btn--small" onClick={onToggleMotion} title={`การเคลื่อนไหว: ${motionLabel}`}>
          <svg className="topbar__icon" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M10 3.6 A6.4 6.4 0 0 0 10 16.4 Z"
              fill="currentColor"
              opacity={reducedMotion ? 0.15 : 0.85}
            />
          </svg>
          {motionLabel}
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={onOpenHelp}>
          วิธีเล่น
        </button>
        <button type="button" className="btn btn--gold btn--small" onClick={onOpenSpellbook}>
          สมุดเวท
          <span className="btn__count">{spellCount}</span>
        </button>
      </nav>
    </header>
  );
}
