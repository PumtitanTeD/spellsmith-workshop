import { RuneGlyph } from '../art/glyphs';
import { getRune } from '../data/runes';
import { ROLE_LABEL_TH } from '../engine/tables';
import { triggerProgress } from '../engine/discovery';
import type { DiscoveryState, RuneId } from '../engine/types';
import { progressLabel } from '../engine/discovery';

const CATEGORY_LABEL: Record<string, string> = {
  element: 'ธาตุ',
  form: 'รูปร่าง',
  behavior: 'พฤติกรรม',
  property: 'คุณสมบัติ',
  special: 'พิเศษ',
};

const ROLE_DESCRIPTION: Record<string, string> = {
  element: 'ธาตุคือแก่นพลังของคาถา วางไว้ช่องแรกจะให้พลังตั้งต้นเต็มที่',
  form: 'รูปร่างกำหนดว่าคาถาจะปรากฏออกมาอย่างไร วางช่องกลางจะขยายรัศมี',
  behavior: 'พฤติกรรมกำหนดวิธีที่คาถาไปถึงเป้า วางช่องสุดท้ายจะเพิ่มพลัง',
  property: 'คุณสมบัติปรับตัวเลขของคาถาทั้งลูก วางช่องกลางจะได้ผลเต็มที่',
  special: 'รูนพิเศษเปลี่ยนกฎของคาถา วางช่องแรกจะยืดระยะเวลา วางช่องสุดท้ายจะเพิ่มพลังแต่ลดเสถียร',
};

interface RuneDetailProps {
  runeId: RuneId | null;
  discovery: DiscoveryState;
  unlocked: boolean;
  inSlots: boolean;
  canAdd: boolean;
  onAdd: () => void;
  onClose: () => void;
}

export function RuneDetail({
  runeId,
  discovery,
  unlocked,
  inSlots,
  canAdd,
  onAdd,
  onClose,
}: RuneDetailProps): React.ReactElement | null {
  const rune = runeId ? getRune(runeId) : undefined;
  if (!rune) return null;

  const progress = triggerProgress(discovery, rune.unlock);

  return (
    <section className={`rune-detail rune-detail--${rune.category}`} aria-label={`รายละเอียด ${rune.nameTH}`}>
      <button type="button" className="rune-detail__close" onClick={onClose} aria-label="ปิดรายละเอียด">
        ×
      </button>
      <header className="rune-detail__head">
        <span className="rune-detail__glyph" aria-hidden="true">
          <RuneGlyph glyph={rune.glyph} size={64} color="currentColor" accent="#ffe9b0" />
        </span>
        <div>
          <p className="rune-detail__cat">{CATEGORY_LABEL[rune.category]}</p>
          <h3 className="rune-detail__name">{rune.nameTH}</h3>
          <p className="rune-detail__en">{rune.nameEN}</p>
        </div>
      </header>

      <p className="rune-detail__summary">{rune.summaryTH}</p>
      <p className="rune-detail__desc">{rune.descriptionTH}</p>
      <p className="rune-detail__role">{ROLE_DESCRIPTION[rune.category]}</p>

      <ul className="tag-list">
        {rune.tags.map((tag) => (
          <li key={tag} className="tag">
            {tag}
          </li>
        ))}
      </ul>

      <blockquote className="rune-detail__lore">“{rune.loreTH}”</blockquote>

      {!unlocked && (
        <div className="rune-detail__unlock">
          <p className="rune-detail__unlock-title">ยังไม่ปลดล็อก</p>
          <p>{rune.hintTH}</p>
          <div className="meter" aria-hidden="true">
            <span
              style={{
                width: `${Math.min(100, Math.round((progress.current / Math.max(1, progress.target)) * 100))}%`,
              }}
            />
          </div>
          <p className="rune-detail__unlock-progress">
            ความคืบหน้า {Math.min(progress.current, progress.target)}/{progress.target} ·{' '}
            {progressLabel(rune.unlock)}
          </p>
        </div>
      )}

      <div className="rune-detail__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={onAdd}
          disabled={!unlocked || !canAdd}
        >
          {!unlocked ? 'ยังปลดล็อกไม่ได้' : inSlots ? 'ใส่ลงช่องอีกครั้ง' : 'ใส่ลงช่อง'}
        </button>
        <span className="rune-detail__slot-role">บทบาทตามช่อง: {ROLE_LABEL_TH.join(' → ')}</span>
      </div>
    </section>
  );
}
