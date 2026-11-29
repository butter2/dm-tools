import { create } from 'zustand';

interface UiState {
  navOpen: boolean;
  searchOpen: boolean;
  dmScreenOpen: boolean;
  wakeLockActive: boolean;
  setNavOpen: (open: boolean) => void;
  toggleNav: () => void;
  setSearchOpen: (open: boolean) => void;
  setDmScreenOpen: (open: boolean) => void;
  setWakeLockActive: (active: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  navOpen: false,
  searchOpen: false,
  dmScreenOpen: false,
  wakeLockActive: false,
  setNavOpen: (navOpen) => set({ navOpen }),
  toggleNav: () => set((s) => ({ navOpen: !s.navOpen })),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setDmScreenOpen: (dmScreenOpen) => set({ dmScreenOpen }),
  setWakeLockActive: (wakeLockActive) => set({ wakeLockActive }),
}));
