import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../IconButton/IconButton';
import './BottomSheet.css';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  leadingAction?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  leadingAction,
  children,
  footer,
}: BottomSheetProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  // Keep latest close handler without re-running the open/focus lifecycle effect
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus sheet on open only if focus is not already inside it
    const openRafId = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel || panel.contains(document.activeElement)) return;
      panel.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(openRafId);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      // Restore focus to trigger element strictly when closing/unmounting
      const triggerEl = previousFocusRef.current;
      requestAnimationFrame(() => {
        if (triggerEl && triggerEl.isConnected) {
          triggerEl.focus?.();
        }
      });
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="cd-sheet-root" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="cd-sheet__scrim" onClick={onClose} aria-hidden="true" />
      <div ref={panelRef} tabIndex={-1} className="cd-sheet__panel">
        <div className="cd-sheet__handle" aria-hidden="true" />
        <header className="cd-sheet__header">
          <div className="cd-sheet__header-left">
            {leadingAction}
            <div className="cd-sheet__heading">
              <h3 id={titleId} className="cd-sheet__title">
                {title}
              </h3>
              {subtitle ? <p className="cd-sheet__subtitle">{subtitle}</p> : null}
            </div>
          </div>
          <IconButton label="Close sheet" icon={<X />} variant="tonal" size="sm" onClick={onClose} />
        </header>
        <div className="cd-sheet__body">{children}</div>
        {footer ? <footer className="cd-sheet__footer">{footer}</footer> : null}
      </div>
    </div>
  );
}
