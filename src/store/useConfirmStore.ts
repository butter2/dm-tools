import { create } from 'zustand';

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'default';
}

interface PendingConfirm extends ConfirmOptions {
  resolve: (result: boolean) => void;
}

interface ConfirmStoreState {
  current: PendingConfirm | null;
  open: (options: ConfirmOptions) => Promise<boolean>;
  close: (result: boolean) => void;
}

export const useConfirmStore = create<ConfirmStoreState>((set, get) => ({
  current: null,
  open: (options) => {
    const prev = get().current;
    if (prev) {
      prev.resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      set({
        current: {
          ...options,
          resolve,
        },
      });
    });
  },
  close: (result) => {
    const current = get().current;
    if (!current) return;
    set({ current: null });
    current.resolve(result);
  },
}));

/**
 * Zobrazí vlastní potvrzovací dialog aplikace a vrátí Promise<boolean>.
 */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return useConfirmStore.getState().open(options);
}
