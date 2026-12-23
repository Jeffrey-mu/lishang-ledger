import { AlertTriangle, LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Dialog } from './Dialog';

interface ConfirmDialogProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  busyLabel = '处理中',
  tone = 'danger',
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog
      variant="confirm"
      labelledBy="confirm-dialog-title"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="dialog__panel confirm">
        <div className={`confirm__icon confirm__icon--${tone}`} aria-hidden="true">
          <AlertTriangle size={22} />
        </div>
        <h2 id="confirm-dialog-title" className="confirm__title">
          {title}
        </h2>
        <div className="confirm__desc">{description}</div>
        <div className="confirm__actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? (
              <>
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
                {busyLabel}
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
