import { type ReactNode, type RefObject, useEffect, useRef } from 'react';

interface DialogProps {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
  variant?: 'modal' | 'drawer' | 'confirm';
  className?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Native <dialog> wrapper: provides focus trapping, Esc handling and a top-layer backdrop
 * without re-implementing browser accessibility behaviour. Clicking the backdrop closes it.
 */
export function Dialog({
  labelledBy,
  onClose,
  children,
  variant = 'modal',
  className = '',
  initialFocusRef,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    const target = initialFocusRef?.current;
    if (target) {
      target.focus({ preventScroll: true });
    }

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target === dialog) {
        onCloseRef.current();
      }
    };
    dialog.addEventListener('click', handleBackdropClick);

    return () => {
      dialog.removeEventListener('click', handleBackdropClick);
      if (dialog.open) dialog.close();
    };
  }, [initialFocusRef]);

  return (
    <dialog
      ref={ref}
      className={`dialog dialog--${variant} ${className}`.trim()}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onCloseRef.current();
      }}
    >
      {children}
    </dialog>
  );
}
