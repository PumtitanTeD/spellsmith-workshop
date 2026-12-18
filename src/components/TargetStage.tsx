import { forwardRef } from 'react';
import { TARGETS, TARGET_BY_ID } from '../data/targets';
import { STATUSES } from '../data/statuses';
import type { TargetId, TargetStatus } from '../engine/types';
import type { TargetResolution } from '../engine/resolve';
import { TargetArt } from './TargetArt';

interface TargetStageProps {
  targetId: TargetId;
  statuses: readonly TargetStatus[];
  resolution: TargetResolution | null;
  reducedMotion: boolean;
  onSelectTarget: (id: TargetId) => void;
  onReset: () => void;
}

export const TargetStage = forwardRef<HTMLDivElement, TargetStageProps>(function TargetStage(
  { targetId, statuses, resolution, reducedMotion, onSelectTarget, onReset },
  targetRef,
) {
  const target = TARGET_BY_ID[targetId];
  const chips = statuses.filter((status) => STATUSES[status]);

  return (
    <section className="target" aria-label="เป้าทดสอบ">
      <header className="target__head">
        <div>
          <h2 className="target__title">เป้าทดสอบ</h2>
          <p className="target__subtitle">{target?.blurbTH ?? ''}</p>
        </div>
        <button type="button" className="btn btn--ghost btn--small" onClick={onReset}>
          คืนสภาพเป้า
        </button>
      </header>

      <div className="target__selector" role="tablist" aria-label="เลือกเป้า">
        {TARGETS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === targetId}
            className={`target-chip ${item.id === targetId ? 'is-active' : ''}`}
            onClick={() => onSelectTarget(item.id)}
            title={item.blurbTH}
          >
            {item.nameTH}
          </button>
        ))}
      </div>

      <div className="target__stage">
        <div className="target__pedestal" ref={targetRef}>
          <TargetArt targetId={targetId} statuses={statuses} reducedMotion={reducedMotion} />
        </div>

        <div className="target__statuses" aria-live="polite">
          {chips.length === 0 ? (
            <span className="target__status-empty">ยังไม่มีสถานะ</span>
          ) : (
            chips.map((status) => (
              <span
                key={status}
                className="status-chip status-chip--sm"
                style={{ ['--status-tone' as string]: STATUSES[status].tone }}
              >
                <span className="status-chip__dot" />
                {STATUSES[status].nameTH}
              </span>
            ))
          )}
        </div>
      </div>

      {resolution && (
        <div className="target__reactions">
          <div className="target__reactions-head">
            <span className="target__reactions-title">ผลกระทบล่าสุด</span>
            <span className="target__reactions-power">อานุภาพ {resolution.appliedPower}%</span>
          </div>
          {resolution.reactions.length === 0 ? (
            <p className="target__reactions-empty">
              คาถานี้ไม่ได้ทำปฏิกิริยากับวัสดุของเป้าเป็นพิเศษ
            </p>
          ) : (
            <ul>
              {resolution.reactions.map((reaction, index) => (
                <li key={`${reaction.labelTH}-${index}`}>
                  <strong>{reaction.labelTH}</strong>
                  <span>{reaction.noteTH}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
});
