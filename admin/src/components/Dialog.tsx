import { useModal } from '../useModal';

export function ConfirmDialog(p: { title: string; body: string; keep: string; confirm: string; tone?: 'danger' | 'primary'; onClose: () => void; onConfirm: () => void }) {
  const { ref, onCancel } = useModal(p.onClose);
  return (
    <dialog ref={ref} onCancel={onCancel} aria-labelledby="confirm-h">
      <div className="dialog-body">
        <h2 id="confirm-h">{p.title}</h2>
        <p>{p.body}</p>
        <div className="dialog-foot">
          <button type="button" className="btn ghost" onClick={p.onClose} autoFocus>{p.keep}</button>
          <button type="button" className={p.tone === 'primary' ? 'btn' : 'btn danger'} onClick={p.onConfirm}>{p.confirm}</button>
        </div>
      </div>
    </dialog>
  );
}
