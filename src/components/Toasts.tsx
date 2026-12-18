import type { ToastMessage } from '../state/useGame';

interface ToastsProps {
  toasts: readonly ToastMessage[];
  onDismiss: (id: string) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps): React.ReactElement {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.tone}`}>
          <div className="toast__body">
            <p className="toast__title">{toast.title}</p>
            {toast.detail && <p className="toast__detail">{toast.detail}</p>}
          </div>
          <button type="button" className="toast__close" onClick={() => onDismiss(toast.id)} aria-label="ปิด">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
