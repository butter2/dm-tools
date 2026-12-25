import { useEffect, useRef } from 'react';
import { AlertTriangle, HelpCircle, Trash2, X } from 'lucide-react';
import { useConfirmStore } from '../../store/useConfirmStore';

export function ConfirmDialog() {
  const current = useConfirmStore((s) => s.current);
  const close = useConfirmStore((s) => s.close);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!current) return;

    // U destruktivních akcí fokus na „Zrušit“, aby náhodný Enter nic nesmazal
    const target =
      current.variant === 'danger' ? cancelBtnRef.current : confirmBtnRef.current;
    target?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(false);
      }
    };

    // Capture fáze zajistí, že Escape zavře pouze tento dialog a ne modaly pod ním
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [current, close]);

  if (!current) return null;

  const variant = current.variant ?? 'default';
  const confirmLabel =
    current.confirmLabel ?? (variant === 'danger' ? 'Smazat' : 'Potvrdit');
  const cancelLabel = current.cancelLabel ?? 'Zrušit';

  const iconWrapperClass =
    variant === 'danger'
      ? 'bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400'
      : variant === 'warning'
        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
        : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300';

  const confirmBtnClass =
    variant === 'danger'
      ? 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500'
      : 'bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-500';

  const Icon =
    variant === 'danger'
      ? Trash2
      : variant === 'warning'
        ? AlertTriangle
        : HelpCircle;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby={
        current.description ? 'confirm-dialog-desc' : undefined
      }
    >
      {/* Backdrop */}
      <div
        onClick={() => close(false)}
        className="fixed inset-0 bg-stone-950/65 backdrop-blur-[2px]"
      />

      {/* Dialog panel */}
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-700 dark:bg-stone-900">
        <div className="flex items-start gap-3.5 p-5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconWrapperClass}`}
          >
            <Icon className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <h2
              id="confirm-dialog-title"
              className="text-base font-bold text-stone-900 dark:text-stone-100"
            >
              {current.title}
            </h2>
            {current.description && (
              <p
                id="confirm-dialog-desc"
                className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-400"
              >
                {current.description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => close(false)}
            aria-label="Zavřít dialog"
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-200 bg-stone-50/70 px-5 py-3.5 dark:border-stone-800 dark:bg-stone-950/40">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={() => close(false)}
            className="h-10 rounded-xl border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={() => close(true)}
            className={`h-10 rounded-xl px-4 text-sm font-semibold shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-stone-900 ${confirmBtnClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
