import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Sheet stack manager.
 *
 * One global popstate dispatcher routes a back press to the topmost sheet
 * only. Each open sheet pushes a history entry; closing a sheet from UI
 * (backdrop/Esc/buttons) pops its entry with suppression so the resulting
 * popstate is ignored instead of closing the sheet beneath it. Body scroll
 * is locked while any sheet is open (nested sheets restore LIFO correctly).
 */
interface SheetEntry {
  id: symbol;
  close: () => void;
  closedByPop: boolean;
}

const sheetStack: SheetEntry[] = [];
let popListenerInstalled = false;
// Counter (not a boolean) so simultaneous programmatic closes each
// suppress exactly one popstate without cancelling each other out.
let suppressNextPops = 0;
let scrollLocks = 0;
let prevOverflow = "";

function ensurePopListener() {
  if (popListenerInstalled) return;
  popListenerInstalled = true;
  window.addEventListener("popstate", () => {
    if (suppressNextPops > 0) {
      suppressNextPops -= 1;
      return;
    }
    const top = sheetStack[sheetStack.length - 1];
    if (top) {
      top.closedByPop = true;
      top.close();
    }
  });
}

function lockScroll() {
  if (scrollLocks === 0) {
    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  scrollLocks += 1;
}

function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) {
    document.body.style.overflow = prevOverflow;
  }
}

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}

export function BottomSheet({ open, onClose, label, children }: BottomSheetProps) {
  const idRef = useRef<symbol | null>(null);
  if (idRef.current === null) idRef.current = Symbol("sheet");
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const id = idRef.current as symbol;
    const entry: SheetEntry = { id, close: () => closeRef.current(), closedByPop: false };
    sheetStack.push(entry);
    ensurePopListener();
    history.pushState({ sheet: true }, "");
    lockScroll();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sheetStack[sheetStack.length - 1] === entry) {
        closeRef.current();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      const idx = sheetStack.indexOf(entry);
      if (idx >= 0) sheetStack.splice(idx, 1);
      unlockScroll();
      if (!entry.closedByPop) {
        // UI-initiated close: pop our history entry and ignore its popstate.
        suppressNextPops += 1;
        history.back();
      }
    };
    // onClose is read through closeRef so identity changes don't re-register.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  // Portal to <body>: inside .screen (z-index: 1 stacking context) the
  // sheet would paint UNDER the bottom navigation (z-index: 10), hiding
  // its bottom action row. At body level the backdrop's z-index wins.
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" aria-hidden="true" />
        {children}
      </section>
    </div>,
    document.body,
  );
}
