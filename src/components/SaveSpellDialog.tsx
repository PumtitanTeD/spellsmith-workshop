import { useEffect, useState } from 'react';

interface SaveSpellDialogProps {
  open: boolean;
  suggestedName: string;
  onCancel: () => void;
  onSave: (name: string) => void;
}

export function SaveSpellDialog({
  open,
  suggestedName,
  onCancel,
  onSave,
}: SaveSpellDialogProps): React.ReactElement | null {
  const [name, setName] = useState(suggestedName);

  useEffect(() => {
    if (open) setName(suggestedName);
  }, [open, suggestedName]);

  if (!open) return null;

  return (
    <div className="modal modal--compact" role="dialog" aria-modal="true" aria-labelledby="save-title">
      <div className="modal__scrim" onClick={onCancel} />
      <div className="modal__panel modal__panel--save">
        <header className="modal__head">
          <div>
            <h2 id="save-title" className="modal__title">
              บันทึกลงสมุดเวท
            </h2>
            <p className="modal__sub">ตั้งชื่อคาถาเพื่อให้จำได้ง่ายในภายหลัง</p>
          </div>
          <button type="button" className="modal__close" onClick={onCancel} aria-label="ปิด">
            ×
          </button>
        </header>
        <label className="field">
          <span className="field__label">ชื่อคาถา</span>
          <input
            className="input"
            value={name}
            maxLength={60}
            autoFocus
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onSave(name);
              if (event.key === 'Escape') onCancel();
            }}
            placeholder={suggestedName}
          />
          <span className="field__hint">สูงสุด 60 ตัวอักษร · เว้นว่างไว้เพื่อใช้ชื่อที่ระบบสร้างให้</span>
        </label>
        <footer className="modal__foot">
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            ยกเลิก
          </button>
          <button type="button" className="btn btn--primary" onClick={() => onSave(name)}>
            บันทึก
          </button>
        </footer>
      </div>
    </div>
  );
}
