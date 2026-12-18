import { useMemo, useState } from 'react';
import { getRune } from '../data/runes';
import type { RuneId } from '../engine/types';
import { decodeShareCode, encodeShareCode, type SharePayload } from '../lib/shareCode';

interface ShareDialogProps {
  open: boolean;
  initial: { runes: RuneId[]; name: string } | null;
  unlocked: readonly RuneId[];
  onClose: () => void;
  onImport: (runes: RuneId[]) => void;
  pushToast: (toast: { tone: 'good' | 'bad' | 'info'; title: string; detail?: string }) => void;
}

type Tab = 'export' | 'import';

export function ShareDialog({
  open,
  initial,
  unlocked,
  onClose,
  onImport,
  pushToast,
}: ShareDialogProps): React.ReactElement | null {
  const [tab, setTab] = useState<Tab>('export');
  const [importText, setImportText] = useState('');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => {
    if (!initial || initial.runes.length === 0) return '';
    const payload: SharePayload = {
      runes: [...initial.runes],
      seed: 0,
      name: initial.name.slice(0, 60),
    };
    try {
      return encodeShareCode(payload);
    } catch {
      return '';
    }
  }, [initial]);

  const decoded = useMemo(() => {
    if (importText.trim().length === 0) return null;
    return decodeShareCode(importText);
  }, [importText]);

  if (!open) return null;

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      pushToast({ tone: 'good', title: 'คัดลอกรหัสสูตรแล้ว' });
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      pushToast({ tone: 'bad', title: 'คัดลอกอัตโนมัติไม่ได้', detail: 'เลือกข้อความแล้วกด Ctrl+C เองได้เลย' });
    }
  };

  const lockedRunes =
    decoded?.ok === true ? decoded.payload.runes.filter((rune) => !unlocked.includes(rune)) : [];

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
      <div className="modal__scrim" onClick={onClose} />
      <div className="modal__panel modal__panel--share">
        <header className="modal__head">
          <div>
            <h2 id="share-title" className="modal__title">
              แชร์สูตร
            </h2>
            <p className="modal__sub">ส่งต่อสูตรด้วยรหัส โดยไม่ต้องออนไลน์หรือมีบัญชี</p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="ปิดหน้าต่างแชร์">
            ×
          </button>
        </header>

        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'export'}
            className={`tab ${tab === 'export' ? 'is-active' : ''}`}
            onClick={() => setTab('export')}
          >
            ส่งออก
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'import'}
            className={`tab ${tab === 'import' ? 'is-active' : ''}`}
            onClick={() => setTab('import')}
          >
            นำเข้า
          </button>
        </div>

        {tab === 'export' ? (
          <div className="share-body">
            {code ? (
              <>
                <p className="share-label">คัดลอกรหัสนี้ให้เพื่อน แล้วให้เขานำเข้าในเกมของเขา</p>
                <code className="share-code" data-testid="share-code">
                  {code}
                </code>
                <div className="share-preview">
                  <span className="share-preview__label">สูตร:</span>
                  {initial?.runes.map((rune, index) => (
                    <span key={`${rune}-${index}`} className="share-preview__rune">
                      {getRune(rune)?.nameTH ?? rune}
                    </span>
                  ))}
                  {initial?.name && <span className="share-preview__name">“{initial.name}”</span>}
                </div>
                <button type="button" className="btn btn--primary" onClick={copy}>
                  {copied ? 'คัดลอกแล้ว ✓' : 'คัดลอกรหัส'}
                </button>
              </>
            ) : (
              <p className="empty__hint">ต้องร่ายคาถาที่สำเร็จก่อนจึงจะแชร์ได้</p>
            )}
          </div>
        ) : (
          <div className="share-body">
            <p className="share-label">วางรหัสสูตรที่ได้รับมา แล้วตรวจตัวอย่างก่อนนำขึ้นโต๊ะเวท</p>
            <textarea
              className="textarea"
              value={importText}
              placeholder="SPS1.…"
              rows={3}
              onChange={(event) => setImportText(event.target.value)}
              aria-label="รหัสสูตรที่จะนำเข้า"
            />
            {decoded && (
              <div className={`share-result ${decoded.ok ? 'is-ok' : 'is-bad'}`}>
                {decoded.ok ? (
                  <>
                    <p className="share-result__title">รหัสถูกต้อง</p>
                    <div className="share-preview">
                      <span className="share-preview__label">สูตร:</span>
                      {decoded.payload.runes.map((rune, index) => (
                        <span key={`${rune}-${index}`} className="share-preview__rune">
                          {getRune(rune)?.nameTH ?? rune}
                        </span>
                      ))}
                      {decoded.payload.name && (
                        <span className="share-preview__name">“{decoded.payload.name}”</span>
                      )}
                    </div>
                    {lockedRunes.length > 0 && (
                      <p className="share-result__warn">
                        สูตรนี้ใช้รูนที่คุณยังไม่ปลดล็อก:{' '}
                        {lockedRunes.map((rune) => getRune(rune)?.nameTH ?? rune).join(', ')}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="share-result__title">นำเข้าไม่ได้</p>
                    <p className="share-result__msg">{decoded.messageTH}</p>
                  </>
                )}
              </div>
            )}
            <button
              type="button"
              className="btn btn--primary"
              disabled={!decoded?.ok || lockedRunes.length > 0}
              onClick={() => {
                if (!decoded?.ok) return;
                onImport(decoded.payload.runes);
                pushToast({ tone: 'good', title: 'นำสูตรขึ้นโต๊ะเวทแล้ว', detail: 'ตรวจรูนแล้วกดร่ายได้เลย' });
                onClose();
              }}
            >
              นำขึ้นโต๊ะเวท
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
