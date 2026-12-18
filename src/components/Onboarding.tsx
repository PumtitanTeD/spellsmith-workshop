interface OnboardingProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    title: '๑. เรียงรูน',
    body: 'ลากรูนจากคลังด้านขวาลงช่องทั้งสาม หรือแตะปุ่ม + บนการ์ดรูน วางรูนหมวดใดในช่องใดก็ได้ — แต่ลำดับช่องมีผลกับคาถาจริง ๆ',
    art: 'slots',
  },
  {
    title: '๒. วาดวงเวทเพื่อร่าย',
    body: 'กดค้างแล้วลากเป็นวงรอบวงเวทให้ครบรอบ คาถาจะทำงานทันที หรือกด “ร่ายทันที” หากถนัดปุ่มมากกว่าการวาด',
    art: 'circle',
  },
  {
    title: '๓. ดูผลบนเป้าจริง',
    body: 'คาถาจะวิ่งไปกระทบเป้าและทิ้งสถานะ เช่น ลุกไหม้ แช่แข็ง ถูกไฟฟ้า ดูตัวเลขผลลัพธ์ แล้วบันทึกหรือแชร์สูตรได้',
    art: 'result',
  },
] as const;

export function Onboarding({ open, onClose }: OnboardingProps): React.ReactElement | null {
  if (!open) return null;

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="modal__scrim" onClick={onClose} />
      <div className="modal__panel modal__panel--onboarding">
        <header className="modal__head">
          <div>
            <h2 id="onboarding-title" className="modal__title">
              ผสมรูน วาดวงเวท แล้วดูผลจริงในหน้าเดียว
            </h2>
            <p className="modal__sub">ยินดีต้อนรับสู่ห้องทำงาน — ใช้เวลาไม่ถึงนาทีก็ร่ายคาถาแรกได้</p>
          </div>
        </header>

        <ol className="onboarding">
          {STEPS.map((step, index) => (
            <li key={step.title} className="onboarding__step">
              <span className="onboarding__num">{index + 1}</span>
              <div>
                <h3 className="onboarding__title">{step.title}</h3>
                <p className="onboarding__body">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <footer className="modal__foot">
          <p className="modal__note">ทุกอย่างทำงานในเบราว์เซอร์ของคุณ ไม่มีการสมัครบัญชีหรือเซิร์ฟเวอร์</p>
          <button type="button" className="btn btn--primary" onClick={onClose} autoFocus>
            เริ่มผสมคาถา
          </button>
        </footer>
      </div>
    </div>
  );
}
