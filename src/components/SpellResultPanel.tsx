import { getRune } from '../data/runes';
import { ARCHETYPES } from '../data/archetypes';
import { STATUSES } from '../data/statuses';
import { ELEMENT_PALETTES } from '../engine/palettes';
import type { RuneId, SpellResult, SpellSuccess, StatKey } from '../engine/types';

const STAT_LABEL: Record<StatKey, string> = {
  power: 'พลัง',
  radius: 'รัศมี',
  duration: 'ระยะเวลา',
  speed: 'ความเร็ว',
  stability: 'เสถียร',
};

const STAT_TONE: Record<StatKey, string> = {
  power: '#ff8a5c',
  radius: '#6fd0ff',
  duration: '#c78bff',
  speed: '#ffe066',
  stability: '#7ee0a1',
};

const STAT_ORDER: StatKey[] = ['power', 'radius', 'duration', 'speed', 'stability'];

const SUGGESTIONS: { label: string; runes: RuneId[] }[] = [
  { label: 'ลูกไฟระเบิด', runes: ['fire', 'orb', 'burst'] },
  { label: 'คลื่นแช่แข็ง', runes: ['ice', 'wave', 'expand'] },
  { label: 'กระแสไฟฟ้า', runes: ['water', 'lightning', 'chain'] },
  { label: 'ตรีเพลิง', runes: ['fire', 'fire', 'fire'] },
];

const FAILURE_LABEL: Record<string, string> = {
  EMPTY: 'ยังไม่มีรูน',
  TOO_MANY_RUNES: 'รูนเกินจำนวน',
  UNKNOWN_RUNE: 'รูนไม่รู้จัก',
  LOCKED_RUNE: 'รูนยังไม่ปลดล็อก',
  NO_ESSENCE: 'ขาดธาตุ',
  NO_MANIFESTATION: 'ไม่มีรูปร่าง',
  ELEMENTAL_DISCORD: 'ธาตุขัดแย้ง',
  VOID_CONSUMPTION: 'สุญญากาศกลืนคาถา',
  TEMPORAL_LOOP: 'เวลาซ้อนวง',
  MIRROR_FEEDBACK: 'เงาสะท้อนซ้อน',
  UNSTABLE_COLLAPSE: 'คาถาล่มสลาย',
};

interface SpellResultPanelProps {
  result: SpellResult | null;
  onLoadRecipe: (runes: RuneId[]) => void;
  onSave: () => void;
  onShare: () => void;
  dirty: boolean;
}

export function SpellResultPanel({
  result,
  onLoadRecipe,
  onSave,
  onShare,
  dirty,
}: SpellResultPanelProps): React.ReactElement {
  if (!result) {
    return (
      <section className="result result--empty" aria-live="polite">
        <div className="result__empty-inner">
          <p className="result__empty-title">ยังไม่ได้ร่ายคาถา</p>
          <p className="result__empty-body">
            เรียงรูน 1–3 ช่อง แล้ววาดวงเวทหรือกด “ร่ายทันที” เพื่อดูผลลัพธ์จริงบนเป้าทดสอบ
          </p>
          <div className="result__suggestions">
            <span className="result__suggestions-label">ลองสูตรเหล่านี้:</span>
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                className="recipe-chip"
                onClick={() => onLoadRecipe(suggestion.runes)}
              >
                {suggestion.label}
                <span className="recipe-chip__runes">
                  {suggestion.runes
                    .map((rune) => getRune(rune)?.nameTH ?? rune)
                    .join(' → ')}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!result.ok) {
    return (
      <section className="result result--failure" aria-live="assertive">
        <div className="result__failure-head">
          <span className="result__failure-badge">ล้มเหลว</span>
          <span className="result__failure-code">{FAILURE_LABEL[result.failure.code] ?? result.failure.code}</span>
        </div>
        <p className="result__failure-msg">{result.failure.messageTH}</p>
        <p className="result__failure-hint">
          <span className="result__hint-label">ลองดู:</span> {result.failure.hintTH}
        </p>
        {result.failure.involved.length > 0 && (
          <ul className="tag-list">
            {result.failure.involved.map((rune) => (
              <li key={rune} className="tag tag--danger">
                {getRune(rune)?.nameTH ?? rune}
              </li>
            ))}
          </ul>
        )}
        <p className="result__canonical">สูตร: {result.canonicalId}</p>
      </section>
    );
  }

  const spell: SpellSuccess = result;
  const palette = ELEMENT_PALETTES[spell.element];

  return (
    <section className="result result--success" aria-live="polite">
      <header className="result__head">
        <div>
          <h2 className="result__name">{spell.nameTH}</h2>
          <p className="result__en">{spell.nameEN}</p>
        </div>
        <div className="result__badges">
          <span className="badge badge--archetype">{ARCHETYPES[spell.archetype].nameTH}</span>
          <span className="badge badge--element" style={{ ['--badge-tone' as string]: palette.glow }}>
            {spell.element.toUpperCase()}
          </span>
        </div>
      </header>

      <p className="result__blurb">{ARCHETYPES[spell.archetype].blurbTH}</p>

      <div className="stats">
        {STAT_ORDER.map((key) => (
          <div key={key} className="stat" style={{ ['--stat-tone' as string]: STAT_TONE[key] }}>
            <span className="stat__label">{STAT_LABEL[key]}</span>
            <div className="stat__track" aria-hidden="true">
              <span className="stat__fill" style={{ width: `${spell.stats[key]}%` }} />
            </div>
            <span className="stat__value">{spell.stats[key]}</span>
          </div>
        ))}
      </div>

      {(spell.resonance || spell.combo) && (
        <div className="result__notes">
          {spell.resonance && (
            <div className="note note--resonance">
              <p className="note__head">
                <strong className="note__title">{spell.resonance.nameTH}</strong>
                <span className="note__kicker">เรโซแนนซ์ ระดับ {spell.resonance.level}</span>
              </p>
              <p className="note__body">{spell.resonance.noteTH}</p>
            </div>
          )}
          {spell.combo && (
            <div className="note note--combo">
              <p className="note__head">
                <strong className="note__title">{spell.combo.nameTH}</strong>
                <span className="note__kicker">ปฏิกิริยาพิเศษ</span>
              </p>
              <p className="note__body">{spell.combo.noteTH}</p>
            </div>
          )}
        </div>
      )}

      <div className="result__statuses">
        <h3 className="result__section-title">สถานะที่เกิดกับเป้า</h3>
        <ul className="status-list">
          {spell.statuses.map((status) => (
            <li key={status} className="status-chip" style={{ ['--status-tone' as string]: STATUSES[status].tone }}>
              <span className="status-chip__dot" />
              {STATUSES[status].nameTH}
            </li>
          ))}
        </ul>
      </div>

      <ul className="tag-list tag-list--tags">
        {spell.tags.map((tag) => (
          <li key={tag} className="tag tag--muted">
            {tag}
          </li>
        ))}
      </ul>

      <details className="result__why">
        <summary>ทำไมคาถานี้ได้ผลแบบนี้</summary>
        <ul className="contrib-list">
          {spell.contributions.map((contribution) => (
            <li key={`${contribution.runeId}-${contribution.slot}`}>
              <span className="contrib-list__slot">ช่อง {contribution.slot + 1}</span>
              <strong>{contribution.labelTH}</strong>
              <span className="contrib-list__deltas">
                {Object.entries(contribution.deltas).length === 0
                  ? 'ให้ธาตุและสถานะ'
                  : Object.entries(contribution.deltas)
                      .map(([stat, delta]) => `${STAT_LABEL[stat as StatKey]} ${delta > 0 ? '+' : ''}${delta}`)
                      .join(' · ')}
              </span>
            </li>
          ))}
        </ul>
        <p className="contrib-list__foot">
          สูตร: <code>{spell.canonicalId}</code> · seed {spell.seed} · engine v{spell.engineVersion}
        </p>
      </details>

      <div className="result__actions">
        <button type="button" className="btn btn--primary btn--small" onClick={onSave}>
          บันทึกลงสมุดเวท
        </button>
        <button type="button" className="btn btn--ghost btn--small" onClick={onShare}>
          แชร์สูตร
        </button>
        {dirty && <span className="result__dirty">สูตรบนโต๊ะเปลี่ยนแล้ว — ผลนี้ยังเป็นของสูตรเดิม</span>}
      </div>
    </section>
  );
}
