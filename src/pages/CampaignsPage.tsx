import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import {
  parseAndValidateBackup,
  type ParsedBackupPreview,
} from '../db/backupService';
import {
  createCampaign,
  deleteCampaign,
  updateCampaign,
} from '../db/repositories';
import { ImportBackupModal } from '../components/backup/ImportBackupModal';
import { confirmDialog } from '../store/useConfirmStore';
import { useSettingsStore } from '../store/useSettingsStore';
import type { Campaign, Ruleset } from '../types/models';

interface CampaignModalProps {
  initial?: Campaign | null;
  onClose: () => void;
}

function CampaignFormModal({ initial, onClose }: CampaignModalProps) {
  const defaultRuleset = useSettingsStore((s) => s.defaultRuleset);
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<'campaign' | 'oneshot'>(
    initial?.kind ?? 'oneshot',
  );
  const [ruleset, setRuleset] = useState<Ruleset>(
    initial?.ruleset ?? defaultRuleset,
  );
  const [description, setDescription] = useState(initial?.description ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      if (initial) {
        await updateCampaign(initial.id, { name, kind, ruleset, description });
      } else {
        await createCampaign({ name, kind, ruleset, description });
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initial || submitting) return;
    const confirmed = await confirmDialog({
      title: `Smazat „${initial.name}“?`,
      description:
        'Kampaň bude trvale odstraněna včetně všech jejích sessions a kampaňových karet.',
      confirmLabel: 'Smazat kampaň',
      variant: 'danger',
    });
    if (!confirmed) return;
    setSubmitting(true);
    try {
      await deleteCampaign(initial.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-[1px]"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-700 dark:bg-stone-900"
      >
        <div className="flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
          <h2 className="text-lg font-bold">
            {initial ? 'Upravit kampaň' : 'Nová kampaň / oneshot'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Název</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Např. Stíny nad Mlýnem"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Typ</label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
                {(
                  [
                    ['oneshot', 'Oneshot'],
                    ['campaign', 'Kampaň'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setKind(value)}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${
                      kind === value
                        ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Edice D&amp;D</label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
                {(
                  [
                    ['5e-2014', '2014'],
                    ['5e-2024', '2024'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRuleset(value)}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${
                      ruleset === value
                        ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                        : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Krátký popis <span className="font-normal text-stone-400">(volitelné)</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="O čem příběh je, úroveň družiny, poznámka k atmosféře…"
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-2 border-t border-stone-200 pt-4 dark:border-stone-800">
          {initial ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleDelete()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Smazat</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={!name.trim() || submitting}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
            >
              {initial ? 'Uložit změny' : 'Vytvořit'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function CampaignsPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsingImport, setParsingImport] = useState(false);
  const [importPreview, setImportPreview] =
    useState<ParsedBackupPreview | null>(null);
  const [importNotice, setImportNotice] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  const data = useLiveQuery(async () => {
    const [campaigns, sessions] = await Promise.all([
      db.campaigns.orderBy('updatedAt').reverse().toArray(),
      db.sessions.toArray(),
    ]);

    const sessionCounts = new Map<string, number>();
    for (const s of sessions) {
      sessionCounts.set(s.campaignId, (sessionCounts.get(s.campaignId) ?? 0) + 1);
    }

    return { campaigns, sessionCounts };
  }, []);

  const handleSelectImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setParsingImport(true);
    setImportNotice(null);
    try {
      const preview = await parseAndValidateBackup(file);
      setImportPreview(preview);
    } catch (err) {
      setImportNotice({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Soubor zálohy se nepodařilo načíst.',
      });
    } finally {
      setParsingImport(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Kampaně &amp; Oneshots
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Vyber kampaň pro otevření seznamu sessions a karet, nebo založ nový oneshot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.dmtools.json,application/json"
            onChange={(e) => void handleSelectImportFile(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={parsingImport}
            onClick={() => fileInputRef.current?.click()}
            title="Importovat kampaň nebo zálohu ze souboru .dmtools.json"
            className="flex h-11 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-xs transition hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            {parsingImport ? (
              <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
            ) : (
              <Upload className="h-4 w-4 text-amber-600" />
            )}
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 active:bg-amber-800"
          >
            <Plus className="h-4 w-4" />
            <span>Nová kampaň / oneshot</span>
          </button>
        </div>
      </div>

      {importNotice && (
        <div
          className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            importNotice.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {importNotice.kind === 'ok' && (
              <Check className="h-4 w-4 shrink-0" />
            )}
            <span>{importNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {data && data.campaigns.length === 0 && (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center dark:border-stone-700 dark:bg-stone-900/40">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
            <ScrollText className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold">
            Zatím tu nemáš žádnou kampaň ani oneshot
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-500 dark:text-stone-400">
            Vytvoř svou první obálku příběhu. U oneshotu se rovnou připraví
            první session, do které můžeš začít psát scénář.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            <span>Vytvořit první kampaň</span>
          </button>
        </div>
      )}

      {data && data.campaigns.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.campaigns.map((campaign) => {
            const count = data.sessionCounts.get(campaign.id) ?? 0;
            return (
              <div
                key={campaign.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs transition hover:border-amber-400/80 hover:shadow-md dark:border-stone-800 dark:bg-stone-900 dark:hover:border-amber-600/60"
              >
                <Link
                  to={`/campaigns/${campaign.id}`}
                  className="block flex-1 focus:outline-none"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
                        campaign.kind === 'oneshot'
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                      }`}
                    >
                      {campaign.kind === 'oneshot' ? (
                        <Sparkles className="h-3 w-3" />
                      ) : (
                        <ScrollText className="h-3 w-3" />
                      )}
                      {campaign.kind === 'oneshot' ? 'Oneshot' : 'Kampaň'}
                    </span>
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                      {campaign.ruleset === '5e-2014' ? '5e 2014' : '5e 2024'}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-stone-900 group-hover:text-amber-700 dark:text-stone-100 dark:group-hover:text-amber-400">
                    {campaign.name}
                  </h2>

                  {campaign.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-stone-600 dark:text-stone-400">
                      {campaign.description}
                    </p>
                  )}
                </Link>

                <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                  <span>
                    {count}{' '}
                    {count === 1
                      ? 'session'
                      : count >= 2 && count <= 4
                        ? 'sessions'
                        : 'sessions'}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(campaign);
                        setModalOpen(true);
                      }}
                      title="Upravit kampaň"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <CampaignFormModal
          initial={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
        />
      )}

      {importPreview && (
        <ImportBackupModal
          preview={importPreview}
          onClose={() => setImportPreview(null)}
          onImported={(result, mode) => {
            const modeLabel =
              mode === 'replace' ? 'nahrazeno ze zálohy' : 'sloučeno ze zálohy';
            setImportPreview(null);
            setImportNotice({
              kind: 'ok',
              text: `Import dokončen (${modeLabel}): ${result.campaignsImported} kampaní, ${result.sessionsImported} sessions, ${result.cardsImported} karet${
                result.mediaImported > 0
                  ? `, ${result.mediaImported} obrázků`
                  : ''
              }.`,
            });
          }}
        />
      )}
    </div>
  );
}
