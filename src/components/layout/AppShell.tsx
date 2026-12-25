import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { Loader2 } from 'lucide-react';
import { seedSrd2014IfFirstRun } from '../../db/rulePackService';
import { useThemeSync } from '../../hooks/useThemeSync';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useUiStore } from '../../store/useUiStore';
import { TopActionBar } from './TopActionBar';
import { NavDrawer } from './NavDrawer';
import { CommandSearchModal } from '../search/CommandSearchModal';
import { DmScreenOverlay } from '../dm-screen/DmScreenOverlay';
import { SettingsModal } from '../settings/SettingsModal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ImageLightbox } from '../ui/ImageLightbox';

export function AppShell() {
  useThemeSync();
  useWakeLock();

  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const setDmScreenOpen = useUiStore((s) => s.setDmScreenOpen);
  const setNavOpen = useUiStore((s) => s.setNavOpen);
  const [seeding, setSeeding] = useState(false);

  // Automatický první import SRD 2014 + výchozího DM Screenu při prvním spuštění prázdné aplikace
  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        setSeeding(true);
        await seedSrd2014IfFirstRun();
      } catch (err) {
        console.warn('Auto-seed SRD 2014 failed:', err);
      } finally {
        if (active) setSeeding(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, []);

  // Globální klávesové zkratky (Ctrl+K pro hledání, Escape pro zavření overlayů)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setDmScreenOpen(false);
        setNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchOpen, setDmScreenOpen, setNavOpen]);

  return (
    <div className="flex min-h-screen flex-col">
      <TopActionBar />
      <NavDrawer />

      {seeding && (
        <div className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Načítám výchozí D&amp;D 5e SRD (2014) a DM Screen…</span>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <CommandSearchModal />
      <DmScreenOverlay />
      <SettingsModal />
      <ConfirmDialog />
      <ImageLightbox />
    </div>
  );
}
