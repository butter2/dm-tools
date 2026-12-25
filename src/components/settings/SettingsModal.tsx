import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowLeft,
  BookMarked,
  Check,
  Database,
  Download,
  DownloadCloud,
  FileJson,
  Loader2,
  Monitor,
  Moon,
  RotateCcw,
  Scale,
  Settings,
  Shield,
  Sun,
  SunMedium,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import {
  createFullBackup,
  downloadBackupFile,
  formatBytes,
  getLastBackupAt,
  importBackup,
  parseAndValidateBackup,
  type ParsedBackupPreview,
} from '../../db/backupService';
import {
  hardResetDatabase,
  importBundledSrd2014,
  resetDefaultDmScreenPins,
} from '../../db/rulePackService';
import { isWakeLockSupported } from '../../hooks/useWakeLock';
import { useCardsViewStore } from '../../store/useCardsViewStore';
import { confirmDialog } from '../../store/useConfirmStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useUiStore } from '../../store/useUiStore';
import type { AppSettings, Ruleset } from '../../types/models';

type SettingsTab = 'appearance' | 'rules' | 'data';

const TABS: Array<{
  id: SettingsTab;
  label: string;
  shortLabel: string;
  icon: typeof Sun;
}> = [
  {
    id: 'appearance',
    label: 'Vzhled & Tablet',
    shortLabel: 'Vzhled',
    icon: Sun,
  },
  {
    id: 'rules',
    label: 'Pravidla & SRD',
    shortLabel: 'Pravidla',
    icon: BookMarked,
  },
  {
    id: 'data',
    label: 'Zálohy & Data',
    shortLabel: 'Zálohy',
    icon: Database,
  },
];

export function SettingsModal() {
  const settingsOpen = useUiStore((s) => s.settingsOpen);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);

  if (!settingsOpen) return null;

  return <SettingsModalContent onClose={() => setSettingsOpen(false)} />;
}

function SettingsModalContent({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { theme, wakeLockMode, scriptFontSize, defaultRuleset, updateSettings } =
    useSettingsStore();
  const wakeLockActive = useUiStore((s) => s.wakeLockActive);
  const wakeLockSupported = isWakeLockSupported();

  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  // Zálohy & import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [includeSystemInExport, setIncludeSystemInExport] = useState(true);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
    getLastBackupAt(),
  );
  const [importPreview, setImportPreview] =
    useState<ParsedBackupPreview | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importDmPins, setImportDmPins] = useState(true);
  const [importSettingsFlag, setImportSettingsFlag] = useState(false);

  const stats = useLiveQuery(async () => {
    const [campaigns, sessions, cards, rulePacks, pins, media] =
      await Promise.all([
        db.campaigns.count(),
        db.sessions.count(),
        db.cards.toArray(),
        db.rulePacks.toArray(),
        db.dmScreenPins.count(),
        db.media.toArray(),
      ]);
    const visibleCards = cards.filter((c) => !c.hiddenInCatalog).length;
    const customCards = cards.filter((c) => !c.isSystem).length;
    const mediaBytes = media.reduce((sum, m) => sum + (m.sizeBytes || 0), 0);
    return {
      campaigns,
      sessions,
      visibleCards,
      totalCards: cards.length,
      customCards,
      rulePacks,
      pins,
      mediaCount: media.length,
      mediaBytes,
    };
  }, []);

  // Zavření klávesou Escape (nejdřív náhled importu, pak celý modal; při běžící akci ignorovat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (busyAction !== null) return;
      e.stopPropagation();
      if (importPreview) {
        setImportPreview(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busyAction, importPreview, onClose]);

  const handleClose = () => {
    if (busyAction !== null) return;
    onClose();
  };

  const handleReimportSrd = async () => {
    setBusyAction('srd');
    setFeedback(null);
    try {
      const res = await importBundledSrd2014({ resetDmScreenPins: false });
      setFeedback({
        kind: 'ok',
        text: `SRD 2014 bylo úspěšně načteno / obnoveno (${res.cardCount} karet). Tvoje kampaně a vlastní karty zůstaly nedotčené.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Chyba při načítání SRD.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetDmScreen = async () => {
    const ok = await confirmDialog({
      title: 'Obnovit výchozí DM Screen?',
      description:
        'Obnoví se 12 základních 5e 2014 taháků. Tvé vlastní připnuté karty se odepnou.',
      confirmLabel: 'Obnovit výchozí',
      variant: 'warning',
    });
    if (!ok) return;
    setBusyAction('dm-screen');
    setFeedback(null);
    try {
      const count = await resetDefaultDmScreenPins();
      setFeedback({
        kind: 'ok',
        text: `Výchozí DM Screen obnoven (${count} dlaždic).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error ? err.message : 'Chyba při obnově DM Screenu.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleHardReset = async () => {
    const first = await confirmDialog({
      title: 'Smazat celou lokální databázi?',
      description:
        'Smaže všechny tvoje kampaně, sessions a vlastní karty a obnoví čisté SRD 2014.',
      confirmLabel: 'Pokračovat',
      variant: 'danger',
    });
    if (!first) return;
    const second = await confirmDialog({
      title: 'Opravdu provést nevratný reset?',
      description:
        'Tato akce je nevratná (pokud nemáš uloženou zálohu .dmtools.json). Opravdu vše smazat?',
      confirmLabel: 'Ano, vše smazat',
      variant: 'danger',
    });
    if (!second) return;

    setBusyAction('reset');
    setFeedback(null);
    try {
      await hardResetDatabase();
      useCardsViewStore.getState().clearCache();
      const res = await importBundledSrd2014({ resetDmScreenPins: true });
      navigate('/');
      setFeedback({
        kind: 'ok',
        text: `Databáze byla vyčištěna a znovu naplněna čistým SRD 2014 (${res.cardCount} karet).`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Chyba při resetu databáze.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportFull = async () => {
    setBusyAction('export');
    setFeedback(null);
    try {
      const backup = await createFullBackup({
        includeSystemCards: includeSystemInExport,
        includeSettings: true,
      });
      const { filename, bytes } = downloadBackupFile(backup);
      setLastBackupAt(backup.exportedAt);
      const mediaSuffix =
        backup.media && backup.media.length > 0
          ? `, ${backup.media.length} obrázků`
          : '';
      setFeedback({
        kind: 'ok',
        text: `Záloha „${filename}“ (${formatBytes(bytes)}) byla vygenerována (${backup.campaigns.length} kampaní, ${backup.sessions.length} sessions, ${backup.cards.length} karet${mediaSuffix}). Můžeš ji nahrát na Google Disk.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Chyba při vytváření zálohy.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset hodnoty, aby šlo vybrat stejný soubor opakovaně
    e.target.value = '';
    if (!file) return;

    setBusyAction('parse');
    setFeedback(null);
    try {
      const preview = await parseAndValidateBackup(file);
      setImportPreview(preview);
      setImportMode('merge');
      setImportDmPins(preview.dmScreenPinsCount > 0);
      setImportSettingsFlag(false);
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Soubor zálohy se nepodařilo načíst.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;

    if (importMode === 'replace') {
      const ok = await confirmDialog({
        title: 'Kompletně přepsat lokální databázi?',
        description:
          'Aktuální lokální kampaně, sessions a změny, které nejsou v tomto souboru zálohy, budou smazány.',
        confirmLabel: 'Přepsat databázi',
        variant: 'danger',
      });
      if (!ok) return;
    }

    setBusyAction('import');
    setFeedback(null);
    try {
      const result = await importBackup(importPreview.backup, {
        mode: importMode,
        importDmScreenPins: importDmPins,
        importSettings: importSettingsFlag,
      });
      const modeLabel =
        importMode === 'replace' ? 'nahrazeno ze zálohy' : 'sloučeno ze zálohy';
      if (importMode === 'replace') {
        useCardsViewStore.getState().clearCache();
        navigate('/');
      }
      setImportPreview(null);
      setFeedback({
        kind: 'ok',
        text: `Import dokončen (${modeLabel}): ${result.campaignsImported} kampaní, ${result.sessionsImported} sessions, ${result.cardsImported} karet${
          result.mediaImported > 0 ? `, ${result.mediaImported} obrázků` : ''
        }${
          result.dmScreenPinsImported > 0
            ? `, ${result.dmScreenPinsImported} dlaždic DM Screenu`
            : ''
        }.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Chyba při importu zálohy.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nastavení"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-[2px]"
      />

      {/* Modal panel */}
      <div className="relative z-10 flex h-[640px] max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-stone-50 shadow-2xl dark:border-stone-700 dark:bg-stone-950">
        {/* Horní hlavička */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3.5 dark:border-stone-800 dark:bg-stone-900 sm:px-5">
          {importPreview ? (
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setImportPreview(null)}
                aria-label="Zpět do nastavení"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-800 disabled:opacity-50 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <FileJson className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-500" />
              <h2 className="truncate text-base font-bold">
                Náhled importu zálohy
              </h2>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <Settings className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-500" />
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold leading-tight">
                  Nastavení
                </h2>
                <p className="hidden truncate text-xs text-stone-500 dark:text-stone-400 sm:block">
                  Vzhled, chování na tabletu, SRD balíčky a zálohy
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleClose}
            aria-label="Zavřít nastavení"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 disabled:opacity-50 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Záložky (skryté během náhledu importu) */}
        {!importPreview && (
          <nav
            aria-label="Sekce nastavení"
            className="grid shrink-0 grid-cols-3 gap-1 border-b border-stone-200 bg-white px-3 py-2 dark:border-stone-800 dark:bg-stone-900 sm:px-5"
          >
            {TABS.map(({ id, label, shortLabel, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setFeedback(null);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    isActive
                      ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-200 dark:ring-amber-800/70'
                      : 'text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{shortLabel}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Obsah */}
        {importPreview ? (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm sm:p-5">
              {/* Metadata souboru */}
              <div className="rounded-xl border border-stone-200 bg-white p-3.5 text-xs dark:border-stone-800 dark:bg-stone-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate font-bold text-stone-800 dark:text-stone-100">
                    {importPreview.fileName}
                  </span>
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    {importPreview.scope === 'campaign'
                      ? 'Jednotlivá kampaň'
                      : 'Kompletní záloha'}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-stone-500 dark:text-stone-400">
                  <span>
                    Velikost: {formatBytes(importPreview.fileSizeBytes)}
                  </span>
                  <span>
                    Exportováno:{' '}
                    {new Date(importPreview.exportedAt).toLocaleString('cs-CZ')}
                  </span>
                </div>
              </div>

              {/* Počty položek */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  ['Kampaně', importPreview.campaignsCount],
                  ['Sessions', importPreview.sessionsCount],
                  ['Vlastní karty', importPreview.customCardsCount],
                  ['SRD karty', importPreview.systemCardsCount],
                  ['Obrázky', importPreview.mediaCount],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-stone-200 bg-white p-2.5 text-center dark:border-stone-800 dark:bg-stone-900"
                  >
                    <div className="text-lg font-bold">{val}</div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      {label}
                    </div>
                  </div>
                ))}
              </div>

              {importPreview.campaignNames.length > 0 && (
                <div className="text-xs text-stone-600 dark:text-stone-400">
                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                    Obsažené kampaně:{' '}
                  </span>
                  {importPreview.campaignNames.slice(0, 6).join(', ')}
                  {importPreview.campaignNames.length > 6 &&
                    ` (+${importPreview.campaignNames.length - 6} dalších)`}
                </div>
              )}

              {/* Režim importu */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                  Jak data nahrát
                </div>

                <label
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white p-3 transition dark:bg-stone-900 ${
                    importMode === 'merge'
                      ? 'border-amber-500 bg-amber-50/70 dark:border-amber-500 dark:bg-amber-950/30'
                      : 'border-stone-200 hover:bg-stone-50 dark:border-stone-800 dark:hover:bg-stone-800/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="import-mode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                    className="mt-0.5 accent-amber-600"
                  />
                  <div className="text-xs">
                    <div className="font-bold text-stone-900 dark:text-stone-100">
                      Sloučit / aktualizovat podle ID (Doporučeno)
                    </div>
                    <p className="mt-0.5 text-stone-600 dark:text-stone-400">
                      Přidá nové kampaně, sessions a karty a aktualizuje ty se
                      stejným ID. Ostatní lokální data zůstanou zachována.
                    </p>
                  </div>
                </label>

                {importPreview.scope === 'full' && (
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white p-3 transition dark:bg-stone-900 ${
                      importMode === 'replace'
                        ? 'border-red-400 bg-red-50/70 dark:border-red-700 dark:bg-red-950/30'
                        : 'border-stone-200 hover:bg-stone-50 dark:border-stone-800 dark:hover:bg-stone-800/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="import-mode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="mt-0.5 accent-red-600"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-stone-900 dark:text-stone-100">
                        Kompletně přepsat lokální databázi
                      </div>
                      <p className="mt-0.5 text-stone-600 dark:text-stone-400">
                        Smaže aktuální lokální stav a nahraje přesný obsah
                        souboru. Ideální pro čistý přenos PC → tablet.
                      </p>
                    </div>
                  </label>
                )}

                {importMode === 'replace' &&
                  !importPreview.includesSystemCards && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Tato záloha neobsahuje systémové SRD karty. Po přepsání
                        je bude potřeba znovu načíst v záložce{' '}
                        <strong>Pravidla &amp; SRD</strong> (nebo zvol režim{' '}
                        <strong>Sloučit</strong>).
                      </span>
                    </div>
                  )}
              </div>

              {/* Volitelné přebírání DM Screenu a nastavení */}
              {(importPreview.dmScreenPinsCount > 0 ||
                importPreview.hasSettings) && (
                <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800">
                  {importPreview.dmScreenPinsCount > 0 &&
                    importMode === 'merge' && (
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700 dark:text-stone-300">
                        <input
                          type="checkbox"
                          checked={importDmPins}
                          onChange={(e) => setImportDmPins(e.target.checked)}
                          className="h-4 w-4 rounded accent-amber-600"
                        />
                        <span>
                          Převzít připnuté dlaždice DM Screenu (
                          {importPreview.dmScreenPinsCount})
                        </span>
                      </label>
                    )}
                  {importPreview.hasSettings && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700 dark:text-stone-300">
                      <input
                        type="checkbox"
                        checked={importSettingsFlag}
                        onChange={(e) =>
                          setImportSettingsFlag(e.target.checked)
                        }
                        className="h-4 w-4 rounded accent-amber-600"
                      />
                      <span>
                        Převzít také nastavení vzhledu, písma a Wake Locku
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>

            <footer className="flex shrink-0 justify-end gap-2 border-t border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900 sm:px-5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setImportPreview(null)}
                className="h-10 rounded-xl px-4 text-xs font-semibold text-stone-600 hover:bg-stone-100 disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Zrušit
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleConfirmImport()}
                className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white transition disabled:opacity-50 ${
                  importMode === 'replace'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {busyAction === 'import' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>
                  {importMode === 'replace'
                    ? 'Přepsat databázi'
                    : 'Importovat data'}
                </span>
              </button>
            </footer>
          </>
        ) : (
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {feedback && (
              <div
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
                  feedback.kind === 'ok'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
                }`}
              >
                {feedback.kind === 'ok' && (
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            {/* ZÁLOŽKA 1: VZHLED & TABLET */}
            {activeTab === 'appearance' && (
              <>
                <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900 sm:p-5">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Sun className="h-4 w-4 text-amber-600" />
                    <h3>Vzhled aplikace</h3>
                  </div>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    Světlý režim má teplý papírový podklad, tmavý režim šetří
                    oči při večerní session.
                  </p>

                  <div className="mt-3.5 grid grid-cols-3 gap-2">
                    {(
                      [
                        ['light', 'Světlý (papír)', Sun],
                        ['dark', 'Tmavý', Moon],
                        ['system', 'Podle systému', Monitor],
                      ] as const
                    ).map(([value, label, Icon]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => updateSettings({ theme: value })}
                        className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-semibold transition ${
                          theme === value
                            ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-900/30 dark:text-amber-200'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900 sm:p-5">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Type className="h-4 w-4 text-amber-600" />
                    <h3>Velikost písma scénáře (čtecí režim)</h3>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2">
                    {(
                      [
                        ['sm', 'Kompaktní'],
                        ['md', 'Střední'],
                        ['lg', 'Velké (tablet)'],
                      ] as Array<[AppSettings['scriptFontSize'], string]>
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() =>
                          updateSettings({ scriptFontSize: value })
                        }
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          scriptFontSize === value
                            ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-900/30 dark:text-amber-200'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <SunMedium className="h-4 w-4 text-amber-600" />
                      <h3>Nevypínat displej (Screen Wake Lock)</h3>
                    </div>
                    {wakeLockActive && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                        Aktivní
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    Zabrání zhasínání obrazovky tabletu během hraní.
                    {!wakeLockSupported && (
                      <span className="ml-1 font-medium text-amber-700 dark:text-amber-400">
                        (Tento prohlížeč Screen Wake Lock API nepodporuje.)
                      </span>
                    )}
                  </p>

                  <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(
                      [
                        ['off', 'Vypnuto'],
                        ['session-only', 'Jen během session'],
                        ['always', 'Vždy zapnuto'],
                      ] as Array<[AppSettings['wakeLockMode'], string]>
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        disabled={!wakeLockSupported}
                        onClick={() => updateSettings({ wakeLockMode: value })}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
                          wakeLockMode === value
                            ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-900/30 dark:text-amber-200'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* ZÁLOŽKA 2: PRAVIDLA & SRD */}
            {activeTab === 'rules' && (
              <>
                <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900 sm:p-5">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <BookMarked className="h-4 w-4 text-amber-600" />
                    <h3>Pravidla &amp; SRD balíčky</h3>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-stone-500 dark:text-stone-400">
                      Výchozí edice pro nové kampaně
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['5e-2014', 'D&D 5e (2014)'],
                          ['5e-2024', 'D&D 5e (2024)'],
                        ] as Array<[Ruleset, string]>
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() =>
                            updateSettings({ defaultRuleset: value })
                          }
                          className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            defaultRuleset === value
                              ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-900/30 dark:text-amber-200'
                              : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-stone-200 pt-4 dark:border-stone-800">
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      SRD 2014 používá pevná deterministická ID — reimport
                      kdykoli bezpečně obnoví omylem smazané nebo poškozené SRD
                      karty bez vlivu na tvoje kampaně, sessions a vlastní
                      homebrew karty.
                    </p>

                    {stats && stats.rulePacks.length > 0 && (
                      <div className="space-y-1.5">
                        {stats.rulePacks.map((pack) => (
                          <div
                            key={pack.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs dark:bg-stone-800/70"
                          >
                            <div>
                              <span className="font-bold">{pack.name}</span>
                              <span className="ml-2 text-stone-500 dark:text-stone-400">
                                ({pack.version})
                              </span>
                            </div>
                            <span className="font-medium text-emerald-700 dark:text-emerald-400">
                              Nainstalováno · {pack.cardCount} karet
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleReimportSrd()}
                        className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
                      >
                        {busyAction === 'srd' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <DownloadCloud className="h-4 w-4" />
                        )}
                        <span>
                          {stats && stats.rulePacks.length > 0
                            ? 'Reimportovat / Obnovit SRD 2014'
                            : 'Načíst SRD 2014 balíček'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleResetDmScreen()}
                        className="inline-flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                      >
                        {busyAction === 'dm-screen' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Shield className="h-4 w-4 text-amber-600" />
                        )}
                        <span>Obnovit výchozí DM Screen</span>
                      </button>
                    </div>
                  </div>
                </section>

                <section className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900 sm:p-5">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Scale className="h-4 w-4 text-amber-600" />
                    <h3>Licence &amp; Zdroje pravidel</h3>
                  </div>
                  <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                    This work includes material taken from the System Reference
                    Document 5.1 (&ldquo;SRD 5.1&rdquo;) by Wizards of the Coast
                    LLC and available at{' '}
                    <a
                      href="https://dnd.wizards.com/resources/systems-reference-document"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-amber-700 underline hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
                    >
                      dnd.wizards.com/resources/systems-reference-document
                    </a>
                    . The SRD 5.1 is licensed under the Creative Commons
                    Attribution 4.0 International License available at{' '}
                    <a
                      href="https://creativecommons.org/licenses/by/4.0/legalcode"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-amber-700 underline hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
                    >
                      creativecommons.org/licenses/by/4.0/legalcode
                    </a>
                    .
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Strukturovaná SRD 5.1 data vycházejí z otevřeného projektu{' '}
                    <a
                      href="https://github.com/5e-bits/5e-database"
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-amber-700 underline hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
                    >
                      5e-bits / 5e-database
                    </a>{' '}
                    (MIT License).
                  </p>
                </section>
              </>
            )}

            {/* ZÁLOŽKA 3: ZÁLOHY & DATA */}
            {activeTab === 'data' && (
              <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900 sm:p-5">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Database className="h-4 w-4 text-amber-600" />
                  <h3>Lokální databáze &amp; Zálohy</h3>
                </div>

                {stats && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {[
                        ['Kampaně', stats.campaigns],
                        ['Sessions', stats.sessions],
                        ['Karty (katalog)', stats.visibleCards],
                        ['Vlastní karty', stats.customCards],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="rounded-xl bg-stone-50 p-3 text-center dark:bg-stone-800/70"
                        >
                          <div className="text-xl font-bold">{value}</div>
                          <div className="text-xs text-stone-500 dark:text-stone-400">
                            {label}
                          </div>
                        </div>
                      ))}
                    </div>
                    {stats.mediaCount > 0 && (
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        Uložené obrázky na kartách:{' '}
                        <strong className="text-stone-700 dark:text-stone-200">
                          {stats.mediaCount}
                        </strong>{' '}
                        ({formatBytes(stats.mediaBytes)})
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-3.5 border-t border-stone-200 pt-4 dark:border-stone-800">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                      Přenos &amp; Záloha (.dmtools.json / Google Disk)
                    </h4>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      Na PC vyexportuj soubor <code>.dmtools.json</code> a ulož
                      ho na Google Disk. Na tabletu ho pak jednoduše vyber
                      tlačítkem Import níže.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {/* Export box */}
                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-stone-800 dark:bg-stone-950/40">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-stone-200">
                          <Download className="h-4 w-4 text-amber-600" />
                          <span>Exportovat zálohu</span>
                        </div>
                        <label className="flex cursor-pointer items-start gap-2 text-xs text-stone-600 dark:text-stone-400">
                          <input
                            type="checkbox"
                            checked={includeSystemInExport}
                            onChange={(e) =>
                              setIncludeSystemInExport(e.target.checked)
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-amber-600"
                          />
                          <span>
                            Zahrnout i systémové SRD karty (soběstačný soubor
                            ~4,5 MB)
                          </span>
                        </label>
                        {lastBackupAt && (
                          <p className="text-[11px] text-stone-400">
                            Poslední export:{' '}
                            {new Date(lastBackupAt).toLocaleString('cs-CZ')}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleExportFull()}
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-3.5 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
                      >
                        {busyAction === 'export' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        <span>Exportovat .dmtools.json</span>
                      </button>
                    </div>

                    {/* Import box */}
                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-stone-800 dark:bg-stone-950/40">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800 dark:text-stone-200">
                          <Upload className="h-4 w-4 text-amber-600" />
                          <span>Importovat ze souboru</span>
                        </div>
                        <p className="text-xs text-stone-600 dark:text-stone-400">
                          Podporuje kompletní zálohu i export jedné kampaně.
                          Před zápisem uvidíš přehled obsahu a zvolíš sloučení
                          nebo přepis.
                        </p>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".json,.dmtools.json,application/json"
                        onChange={(e) => void handleSelectBackupFile(e)}
                        className="hidden"
                      />

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
                      >
                        {busyAction === 'parse' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        <span>Vybrat soubor .dmtools.json</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4 dark:border-stone-800">
                  <p className="text-xs text-stone-400">
                    Všechna data jsou uložena lokálně v prohlížeči (IndexedDB) a
                    fungují plně offline.
                  </p>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleHardReset()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 dark:hover:bg-red-950/60"
                  >
                    {busyAction === 'reset' ? (
                      <RotateCcw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Resetovat lokální databázi</span>
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
