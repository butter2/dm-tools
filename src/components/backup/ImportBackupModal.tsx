import { useEffect, useState } from 'react';
import { AlertTriangle, FileJson, Loader2, Upload, X } from 'lucide-react';
import {
  formatBytes,
  importBackup,
  type ImportBackupResult,
  type ParsedBackupPreview,
} from '../../db/backupService';
import { useCardsViewStore } from '../../store/useCardsViewStore';
import { confirmDialog } from '../../store/useConfirmStore';

interface ImportBackupModalProps {
  preview: ParsedBackupPreview;
  onClose: () => void;
  onImported: (result: ImportBackupResult, mode: 'merge' | 'replace') => void;
}

export function ImportBackupModal({
  preview,
  onClose,
  onImported,
}: ImportBackupModalProps) {
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importDmPins, setImportDmPins] = useState(
    preview.dmScreenPinsCount > 0,
  );
  const [importSettingsFlag, setImportSettingsFlag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  const handleConfirm = async () => {
    if (busy) return;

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

    setBusy(true);
    setError(null);
    try {
      const result = await importBackup(preview.backup, {
        mode: importMode,
        importDmScreenPins: importDmPins,
        importSettings: importSettingsFlag,
      });
      if (importMode === 'replace') {
        useCardsViewStore.getState().clearCache();
      }
      onImported(result, importMode);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Chyba při importu zálohy.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Náhled importu zálohy"
    >
      <div
        onClick={() => !busy && onClose()}
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-[2px]"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-stone-200 bg-stone-50 shadow-2xl dark:border-stone-700 dark:bg-stone-950">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-white px-5 py-4 dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold">Náhled importu</h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Zavřít"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-50 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </div>
          )}

          {/* Metadata */}
          <div className="rounded-xl border border-stone-200 bg-white p-3.5 text-xs dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="truncate font-bold text-stone-800 dark:text-stone-100">
                {preview.fileName}
              </span>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                {preview.scope === 'campaign'
                  ? 'Jednotlivá kampaň'
                  : 'Kompletní záloha'}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-stone-500 dark:text-stone-400">
              <span>Velikost: {formatBytes(preview.fileSizeBytes)}</span>
              <span>
                Exportováno:{' '}
                {new Date(preview.exportedAt).toLocaleString('cs-CZ')}
              </span>
            </div>
          </div>

          {/* Počty položek */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Kampaně', preview.campaignsCount],
              ['Sessions', preview.sessionsCount],
              ['Vlastní karty', preview.customCardsCount],
              ['Obrázky', preview.mediaCount],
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

          {preview.campaignNames.length > 0 && (
            <div className="text-xs text-stone-600 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-200">
                Obsažené kampaně:{' '}
              </span>
              {preview.campaignNames.slice(0, 6).join(', ')}
              {preview.campaignNames.length > 6 &&
                ` (+${preview.campaignNames.length - 6} dalších)`}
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
                name="campaign-import-mode"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
                className="mt-0.5 accent-amber-600"
              />
              <div className="text-xs">
                <div className="font-bold text-stone-900 dark:text-stone-100">
                  Sloučit / aktualizovat podle ID (Doporučeno)
                </div>
                <p className="mt-0.5 text-stone-600 dark:text-stone-400">
                  Přidá nové kampaně, sessions, karty a obrázky a aktualizuje ty
                  se stejným ID. Ostatní lokální data zůstanou zachována.
                </p>
              </div>
            </label>

            {preview.scope === 'full' && (
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white p-3 transition dark:bg-stone-900 ${
                  importMode === 'replace'
                    ? 'border-red-400 bg-red-50/70 dark:border-red-700 dark:bg-red-950/30'
                    : 'border-stone-200 hover:bg-stone-50 dark:border-stone-800 dark:hover:bg-stone-800/50'
                }`}
              >
                <input
                  type="radio"
                  name="campaign-import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-0.5 accent-red-600"
                />
                <div className="text-xs">
                  <div className="font-bold text-stone-900 dark:text-stone-100">
                    Kompletně přepsat lokální databázi
                  </div>
                  <p className="mt-0.5 text-stone-600 dark:text-stone-400">
                    Smaže aktuální lokální stav a nahraje přesný obsah souboru.
                  </p>
                </div>
              </label>
            )}

            {importMode === 'replace' && !preview.includesSystemCards && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Tato záloha neobsahuje systémové SRD karty. Po přepsání je
                  bude potřeba znovu načíst v Nastavení.
                </span>
              </div>
            )}
          </div>

          {(preview.dmScreenPinsCount > 0 || preview.hasSettings) && (
            <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800">
              {preview.dmScreenPinsCount > 0 && importMode === 'merge' && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={importDmPins}
                    onChange={(e) => setImportDmPins(e.target.checked)}
                    className="h-4 w-4 rounded accent-amber-600"
                  />
                  <span>
                    Převzít připnuté dlaždice DM Screenu (
                    {preview.dmScreenPinsCount})
                  </span>
                </label>
              )}
              {preview.hasSettings && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={importSettingsFlag}
                    onChange={(e) => setImportSettingsFlag(e.target.checked)}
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

        <footer className="flex shrink-0 justify-end gap-2 border-t border-stone-200 bg-white px-5 py-3.5 dark:border-stone-800 dark:bg-stone-900">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-10 rounded-xl px-4 text-xs font-semibold text-stone-600 hover:bg-stone-100 disabled:opacity-50 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            Zrušit
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white transition disabled:opacity-50 ${
              importMode === 'replace'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {busy ? (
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
      </div>
    </div>
  );
}
