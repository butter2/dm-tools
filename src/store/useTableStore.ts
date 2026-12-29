import { create } from 'zustand';
import { addCardToTray } from '../db/runtimeRepository';

export interface FloatingWindow {
  windowId: string;
  kind: 'card' | 'scratchpad';
  cardId?: string;
  x: number;
  y: number;
  width: number;
  zIndex: number;
  pinned: boolean;
}

interface TableState {
  activeSessionId: string | null;
  windows: FloatingWindow[];
  topZ: number;
  setActiveSession: (sessionId: string | null) => void;
  openCard: (cardId: string, options?: { pin?: boolean; addToTray?: boolean }) => void;
  openScratchpad: () => void;
  closeWindow: (windowId: string) => void;
  closeCardWindow: (cardId: string) => void;
  closeUnpinned: () => void;
  togglePin: (windowId: string) => void;
  moveWindow: (windowId: string, x: number, y: number, autoPin?: boolean) => void;
  toggleWindowSize: (windowId: string) => void;
  bringToFront: (windowId: string) => void;
  clampWindowsToViewport: () => void;
  closeAllWindows: () => void;
}

const DEFAULT_WIDTH = 420;
const WIDE_WIDTH = 560;
const HEADER_HEIGHT = 56;
const TRAY_WIDTH_DESKTOP = 240;

function computeInitialPosition(pinnedCount: number): {
  x: number;
  y: number;
  width: number;
} {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  const width = Math.min(DEFAULT_WIDTH, Math.max(300, vw - 24));
  // Odpovídá lg: breakpointu (1024 px) — na tabletu na výšku je panel zasouvací
  const rightMargin = vw >= 1024 ? TRAY_WIDTH_DESKTOP + 16 : 12;

  const baseX = Math.max(12, vw - rightMargin - width);
  const baseY = HEADER_HEIGHT + 16;

  // Mírný kaskádový posun, pokud už na stole leží připnuté karty
  const offset = (pinnedCount % 5) * 26;
  const x = Math.max(12, baseX - offset);
  const y = Math.min(Math.max(HEADER_HEIGHT + 8, baseY + offset), Math.max(HEADER_HEIGHT + 8, vh - 220));

  return { x, y, width };
}

export const useTableStore = create<TableState>((set, get) => ({
  activeSessionId: null,
  windows: [],
  topZ: 40,

  setActiveSession: (sessionId) =>
    set((state) => {
      if (state.activeSessionId === sessionId) return state;
      return { activeSessionId: sessionId, windows: [], topZ: 40 };
    }),

  openCard: (cardId, options) => {
    const { activeSessionId, windows, topZ } = get();
    const shouldAddToTray = options?.addToTray !== false;

    if (shouldAddToTray && activeSessionId) {
      void addCardToTray(activeSessionId, cardId);
    }

    // Pokud už je karta otevřená, jen ji přeneseme navrch
    const existing = windows.find(
      (w) => w.kind === 'card' && w.cardId === cardId,
    );
    if (existing) {
      const nextZ = topZ + 1;
      set({
        topZ: nextZ,
        windows: windows.map((w) =>
          w.windowId === existing.windowId
            ? {
                ...w,
                zIndex: nextZ,
                pinned: options?.pin ? true : w.pinned,
              }
            : w,
        ),
      });
      return;
    }

    // Zachováme připnutá okna, nahradíme případný předchozí nepřipnutý rychlý náhled
    const kept = windows.filter((w) => w.pinned);
    const pos = computeInitialPosition(kept.length);
    const nextZ = topZ + 1;

    const newWin: FloatingWindow = {
      windowId: crypto.randomUUID(),
      kind: 'card',
      cardId,
      x: pos.x,
      y: pos.y,
      width: pos.width,
      zIndex: nextZ,
      pinned: Boolean(options?.pin),
    };

    set({
      topZ: nextZ,
      windows: [...kept, newWin],
    });
  },

  openScratchpad: () => {
    const { windows, topZ } = get();
    const existing = windows.find((w) => w.kind === 'scratchpad');
    if (existing) {
      const nextZ = topZ + 1;
      set({
        topZ: nextZ,
        windows: windows.map((w) =>
          w.windowId === existing.windowId ? { ...w, zIndex: nextZ } : w,
        ),
      });
      return;
    }

    const pos = computeInitialPosition(windows.length);
    const nextZ = topZ + 1;
    const newWin: FloatingWindow = {
      windowId: crypto.randomUUID(),
      kind: 'scratchpad',
      x: pos.x,
      y: pos.y,
      width: pos.width,
      zIndex: nextZ,
      // Scratchpad se otevírá rovnou připnutý, aby ho nezavřel tap do scénáře
      pinned: true,
    };

    set({
      topZ: nextZ,
      windows: [...windows, newWin],
    });
  },

  closeWindow: (windowId) =>
    set((state) => ({
      windows: state.windows.filter((w) => w.windowId !== windowId),
    })),

  closeCardWindow: (cardId) =>
    set((state) => ({
      windows: state.windows.filter(
        (w) => !(w.kind === 'card' && w.cardId === cardId),
      ),
    })),

  closeUnpinned: () =>
    set((state) => {
      if (!state.windows.some((w) => !w.pinned)) return state;
      return { windows: state.windows.filter((w) => w.pinned) };
    }),

  togglePin: (windowId) =>
    set((state) => ({
      windows: state.windows.map((w) =>
        w.windowId === windowId ? { ...w, pinned: !w.pinned } : w,
      ),
    })),

  moveWindow: (windowId, x, y, autoPin = false) =>
    set((state) => ({
      windows: state.windows.map((w) =>
        w.windowId === windowId
          ? { ...w, x, y, pinned: autoPin ? true : w.pinned }
          : w,
      ),
    })),

  toggleWindowSize: (windowId) =>
    set((state) => {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
      return {
        windows: state.windows.map((w) => {
          if (w.windowId !== windowId) return w;
          const nextWidth =
            w.width >= WIDE_WIDTH - 20
              ? Math.min(DEFAULT_WIDTH, vw - 24)
              : Math.min(WIDE_WIDTH, vw - 24);
          const clampedX = Math.max(8, Math.min(w.x, vw - nextWidth - 8));
          return { ...w, width: nextWidth, x: clampedX };
        }),
      };
    }),

  bringToFront: (windowId) =>
    set((state) => {
      const nextZ = state.topZ + 1;
      return {
        topZ: nextZ,
        windows: state.windows.map((w) =>
          w.windowId === windowId ? { ...w, zIndex: nextZ } : w,
        ),
      };
    }),

  clampWindowsToViewport: () =>
    set((state) => {
      if (state.windows.length === 0 || typeof window === 'undefined') {
        return state;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxWidth = Math.max(280, vw - 16);
      return {
        windows: state.windows.map((w) => {
          const width = Math.min(w.width, maxWidth);
          const x = Math.max(8, Math.min(w.x, vw - width - 8));
          const y = Math.max(HEADER_HEIGHT + 4, Math.min(w.y, Math.max(HEADER_HEIGHT + 4, vh - 120)));
          return { ...w, width, x, y };
        }),
      };
    }),

  closeAllWindows: () =>
    set((state) => ({
      windows: state.windows.filter((w) => w.kind === 'scratchpad'),
    })),
}));
