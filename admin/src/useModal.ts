import { useEffect, useRef, useState, type SyntheticEvent } from 'react';

/** A native <dialog>: Escape closes it, focus is trapped and returns to the button that opened it. */
export function useModal(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  // read during the first render, before the dialog takes focus (an effect runs twice in StrictMode and would see the dialog)
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
      if (opener?.isConnected) opener.focus(); // the dialog unmounts, so the browser can't restore focus itself
    };
  }, [opener]);
  return { ref, onClose, onCancel: (e: SyntheticEvent) => { e.preventDefault(); onClose(); } };
}
