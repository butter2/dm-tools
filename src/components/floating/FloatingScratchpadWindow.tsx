import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  Eraser,
  GripHorizontal,
  Loader2,
  Maximize2,
  Minimize2,
  NotebookPen,
  Pin,
  PinOff,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { updateSessionScratchpad } from '../../db/runtimeRepository';
import { confirmDialog } from '../../store/useConfirmStore';
import { useTableStore, type FloatingWindow } from '../../store/useTableStore';

interface FloatingScratchpadWindowProps {
  win: FloatingWindow;
}

export function FloatingScratchpadWindow({
  win,
}: FloatingScratchpadWindowProps) {
  const activeSessionId = useTableStore((s) => s.activeSessionId);
  const closeWindow = useTableStore((s) => s.closeWindow);
  const togglePin = useTableStore((s) => s.togglePin);
  const moveWindow = useTableStore((s) => s.moveWindow);
  const toggleWindowSize = useTableStore((s) => s.toggleWindowSize);
  const bringToFront = useTableStore((s) => s.bringToFront);

  const runtime = useLiveQuery(
    async () =>
      activeSessionId
        ? ((await db.sessionRuntime.get(activeSessionId)) ?? null)
        : null,
    [activeSessionId],
  );

  const [text, setText] = useState('');
  const [initializedFor, setInitializedFor] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<
    'idle' | 'dirty' | 'saving' | 'saved'
  >('idle');
  const latestTextRef = useRef(text);
  const dirtyRef = useRef(false);
  latestTextRef.current = text;

  useEffect(() => {
    if (
      activeSessionId &&
      runtime !== undefined &&
      initializedFor !== activeSessionId
    ) {
      setText(runtime?.scratchpad ?? '');
      setInitializedFor(activeSessionId);
      setSaveStatus('idle');
      dirtyRef.current = false;
    }
  }, [activeSessionId, runtime, initializedFor]);

  const persist = useCallback(
    async (value: string) => {
      if (!activeSessionId) return;
      setSaveStatus('saving');
      dirtyRef.current = false;
      await updateSessionScratchpad(activeSessionId, value);
      setSaveStatus('saved');
    },
    [activeSessionId],
  );

  useEffect(() => {
    if (saveStatus !== 'dirty') return;
    const timer = window.setTimeout(() => {
      void persist(latestTextRef.current);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [saveStatus, text, persist]);

  // Flush při zavření okna nebo odchodu ze session
  useEffect(() => {
    return () => {
      if (dirtyRef.current && activeSessionId) {
        void updateSessionScratchpad(activeSessionId, latestTextRef.current);
      }
    };
  }, [activeSessionId]);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    bringToFront(win.windowId);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const nextX = Math.max(8, Math.min(drag.origX + dx, vw - win.width - 8));
    const nextY = Math.max(60, Math.min(drag.origY + dy, vh - 100));
    moveWindow(win.windowId, nextX, nextY, true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleClose = () => {
    if (dirtyRef.current && activeSessionId) {
      dirtyRef.current = false;
      void updateSessionScratchpad(activeSessionId, latestTextRef.current);
    }
    closeWindow(win.windowId);
  };

  const handleClear = async () => {
    if (!text.trim() || !activeSessionId) return;
    const ok = await confirmDialog({
      title: 'Smazat rychlé DM poznámky?',
      description: 'Vymaže celý obsah scratchpadu pro tuto session.',
      confirmLabel: 'Vymazat',
      variant: 'warning',
    });
    if (!ok) return;
    setText('');
    dirtyRef.current = false;
    await persist('');
  };

  const isWide = win.width >= 520;

  return (
    <section
      style={{
        left: win.x,
        top: win.y,
        width: win.width,
        zIndex: win.zIndex,
      }}
      onPointerDown={() => bringToFront(win.windowId)}
      onClick={(e) => e.stopPropagation()}
      className={`fixed flex max-h-[78vh] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-2xl border border-t-4 border-t-amber-600 bg-white shadow-2xl dark:border-t-amber-500 dark:bg-stone-900 ${
        win.pinned
          ? 'border-amber-400/80 ring-1 ring-amber-400/30 dark:border-amber-600/70'
          : 'border-stone-200 dark:border-stone-700'
      }`}
    >
      {/* Přetahovatelná hlavička okna */}
      <header
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex cursor-grab touch-none select-none items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/90 px-3 py-2 active:cursor-grabbing dark:border-stone-800 dark:bg-stone-950/70"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <GripHorizontal className="h-4 w-4 shrink-0 text-stone-400" />
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
            <NotebookPen className="h-3.5 w-3.5" />
          </span>
          <h2 className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
            DM Scratchpad
          </h2>
          {win.pinned && (
            <span className="hidden rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 sm:inline">
              Připnuto
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => togglePin(win.windowId)}
            title={
              win.pinned
                ? 'Odepnout okno (zavře se tapnutím mimo)'
                : 'Připnout na stůl (zůstane otevřené)'
            }
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
              win.pinned
                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/50 dark:text-amber-300'
                : 'text-stone-500 hover:bg-stone-200/80 dark:text-stone-400 dark:hover:bg-stone-800'
            }`}
          >
            {win.pinned ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleWindowSize(win.windowId)}
            title={isWide ? 'Zúžit okno' : 'Rozšířit okno'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-200/80 dark:text-stone-400 dark:hover:bg-stone-800 sm:flex"
          >
            {isWide ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Zavřít DM Scratchpad"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-red-100 hover:text-red-700 dark:text-stone-400 dark:hover:bg-red-950/60 dark:hover:text-red-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Textová plocha pro poznámky */}
      <div className="flex flex-1 flex-col p-3">
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (activeSessionId) setInitializedFor(activeSessionId);
            dirtyRef.current = true;
            setSaveStatus('dirty');
          }}
          onBlur={() => {
            if (dirtyRef.current) {
              void persist(latestTextRef.current);
            }
          }}
          rows={11}
          placeholder={
            'Rychlé poznámky během hraní…\n\n• HP nepřátel / iniciativa\n• Jména improvizovaných NPC\n• Co hráči slíbili / loot\n• Nápady na příště'
          }
          className="min-h-[240px] w-full flex-1 resize-y rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-sm leading-relaxed text-stone-800 outline-none placeholder:text-stone-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-100 dark:focus:bg-stone-950"
        />

        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-400">
          <span>
            {saveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Ukládám…
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Uloženo k session
              </span>
            )}
            {saveStatus === 'dirty' && 'Ukládám…'}
            {saveStatus === 'idle' && 'Automaticky se ukládá k této session'}
          </span>

          {text.trim().length > 0 && (
            <button
              type="button"
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-stone-500 transition hover:bg-red-50 hover:text-red-600 dark:text-stone-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Vymazat</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
