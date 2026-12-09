import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Download,
  FileText,
  Layers,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import {
  createCampaignBackup,
  downloadBackupFile,
  formatBytes,
} from '../db/backupService';
import {
  createSession,
  deleteSession,
  moveSessionOrder,
} from '../db/repositories';
import { useCardsViewStore } from '../store/useCardsViewStore';
import type { ReturnOrigin } from '../utils/navigation';
import { CardListView } from '../components/cards/CardListView';
import type { Session } from '../types/models';

function NewSessionModal({
  campaignId,
  onClose,
}: {
  campaignId: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [openEditorAfter, setOpenEditorAfter] = useState(true);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const session = await createSession({ campaignId, title, summary });
    onClose();
    if (openEditorAfter) {
      navigate(`/sessions/${session.id}/edit`);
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
          <h2 className="text-lg font-bold">Nová session</h2>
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
            <label className="mb-1 block text-sm font-medium">Název session</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Např. Session 1: Příjezd do vesnice"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Stručné shrnutí <span className="font-normal text-stone-400">(volitelné)</span>
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Krátký 1-řádkový popisek pro orientaci v seznamu"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-stone-700 dark:text-stone-300">
            <input
              type="checkbox"
              checked={openEditorAfter}
              onChange={(e) => setOpenEditorAfter(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-600"
            />
            <span>Po vytvoření rovnou otevřít editor scénáře</span>
          </label>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            Zrušit
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
          >
            Vytvořit session
          </button>
        </div>
      </form>
    </div>
  );
}

export function CampaignDetailPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const activeTab = useCardsViewStore((s) =>
    campaignId ? (s.campaignTabs[campaignId] ?? 'sessions') : 'sessions',
  );
  const setCampaignTab = useCardsViewStore((s) => s.setCampaignTab);
  const setActiveTab = (tab: 'sessions' | 'cards') => {
    if (campaignId) setCampaignTab(campaignId, tab);
  };
  const [newSessionOpen, setNewSessionOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    if (!campaignId) return null;
    const [campaign, sessions, cards] = await Promise.all([
      db.campaigns.get(campaignId),
      db.sessions.where('campaignId').equals(campaignId).sortBy('order'),
      db.cards.where('campaignId').equals(campaignId).toArray(),
    ]);
    return { campaign, sessions, cards };
  }, [campaignId]);

  if (data === undefined) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-stone-500">
        Načítám kampaň…
      </div>
    );
  }

  if (!data || !data.campaign) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center">
        <p className="text-stone-600 dark:text-stone-400">
          Kampaň nebyla nalezena.
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-amber-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Zpět na kampaně
        </Link>
      </div>
    );
  }

  const { campaign, sessions, cards } = data;
  const campaignOrigin: ReturnOrigin = {
    pathname: `/campaigns/${campaign.id}`,
    label: `Zpět do kampaně ${campaign.name}`,
    canGoBack: true,
  };

  const handleDeleteSession = async (session: Session) => {
    const ok = window.confirm(`Opravdu smazat session „${session.title}“?`);
    if (!ok) return;
    await deleteSession(session.id);
  };

  const handleExportCampaign = async () => {
    try {
      const { backup } = await createCampaignBackup(campaign.id);
      const { filename, bytes } = downloadBackupFile(backup, campaign.name);
      setExportNotice(
        `Exportováno „${filename}“ (${formatBytes(bytes)}, ${backup.sessions.length} sessions, ${backup.cards.length} karet).`,
      );
      setTimeout(() => setExportNotice(null), 6000);
    } catch (err) {
      setExportNotice(
        err instanceof Error ? err.message : 'Export kampaně selhal.',
      );
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Hlavička kampaně */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              {campaign.kind === 'oneshot' ? 'Oneshot' : 'Kampaň'}
            </span>
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-400">
              {campaign.ruleset === '5e-2014' ? 'D&D 5e 2014' : 'D&D 5e 2024'}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            {campaign.name}
          </h1>
          {campaign.description && (
            <p className="mt-1 max-w-2xl text-sm text-stone-600 dark:text-stone-400">
              {campaign.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportCampaign()}
            title="Exportovat tuto kampaň / oneshot jako .dmtools.json"
            className="flex h-11 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-xs transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Download className="h-4 w-4 text-amber-600" />
            <span>Export</span>
          </button>

          {activeTab === 'sessions' ? (
            <button
              type="button"
              onClick={() => setNewSessionOpen(true)}
              className="flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              <span>Nová session</span>
            </button>
          ) : (
            <Link
              to={`/cards/new?scope=campaign&campaignId=${campaign.id}`}
              state={{ from: campaignOrigin }}
              className="flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              <span>Nová karta kampaně</span>
            </Link>
          )}
        </div>
      </div>

      {exportNotice && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          <Check className="h-4 w-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Záložky */}
      <div className="mt-6 flex gap-1 border-b border-stone-200 dark:border-stone-800">
        <button
          type="button"
          onClick={() => setActiveTab('sessions')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === 'sessions'
              ? 'border-amber-600 text-amber-700 dark:border-amber-500 dark:text-amber-400'
              : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span>Sessions ({sessions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('cards')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === 'cards'
              ? 'border-amber-600 text-amber-700 dark:border-amber-500 dark:text-amber-400'
              : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Karty kampaně ({cards.length})</span>
        </button>
      </div>

      {/* Obsah záložky: Sessions */}
      {activeTab === 'sessions' && (
        <div className="mt-5">
          {sessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center dark:border-stone-700 dark:bg-stone-900/40">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                V této kampani zatím nejsou žádné sessions.
              </p>
              <button
                type="button"
                onClick={() => setNewSessionOpen(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
              >
                <Plus className="h-4 w-4" />
                <span>Přidat první session</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Kliknutím na session ji otevřeš k hraní u stolu (čtecí režim).
                Pro úpravu scénáře použij ikonu tužky.
              </p>

              {sessions.map((session, index) => (
                <div
                  key={session.id}
                  className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-amber-400/80 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-amber-600/60"
                >
                  {/* Klikatelná hlavní plocha -> PLAY režim */}
                  <Link
                    to={`/sessions/${session.id}`}
                    className="group flex min-w-0 flex-1 items-center gap-3.5"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 font-bold text-amber-700 transition group-hover:bg-amber-600 group-hover:text-white dark:bg-amber-900/30 dark:text-amber-400 dark:group-hover:bg-amber-600 dark:group-hover:text-white">
                      <Play className="h-4 w-4 translate-x-0.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-stone-400">
                          #{session.order}
                        </span>
                        <h3 className="truncate font-semibold text-stone-900 group-hover:text-amber-700 dark:text-stone-100 dark:group-hover:text-amber-400">
                          {session.title}
                        </h3>
                      </div>
                      {session.summary && (
                        <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
                          {session.summary}
                        </p>
                      )}
                    </div>
                  </Link>

                  {/* Akce u session */}
                  <div className="flex shrink-0 items-center gap-1">
                    {sessions.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() =>
                            void moveSessionOrder(campaign.id, session.id, 'up')
                          }
                          title="Posunout nahoru"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={index === sessions.length - 1}
                          onClick={() =>
                            void moveSessionOrder(campaign.id, session.id, 'down')
                          }
                          title="Posunout dolů"
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </>
                    )}

                    <Link
                      to={`/sessions/${session.id}/edit`}
                      title="Upravit scénář session"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 text-stone-600 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700 dark:border-stone-700 dark:text-stone-300 dark:hover:border-amber-600 dark:hover:bg-amber-900/30 dark:hover:text-amber-300"
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(session)}
                      title="Smazat session"
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Obsah záložky: Karty kampaně */}
      {activeTab === 'cards' && (
        <div className="mt-5">
          <CardListView
            viewKey={`campaign:${campaign.id}`}
            cards={cards}
            backOrigin={campaignOrigin}
            newCardUrl={`/cards/new?scope=campaign&campaignId=${campaign.id}`}
            newCardLabel="Vytvořit první kartu kampaně"
            emptyTitle={`V kampani „${campaign.name}“ zatím nejsou žádné karty`}
            emptyDescription="Přidej NPC, lokace, itemy, vlastní příšery nebo poznámky, které pak snadno prolinkuješ přes @ do scénářů sessions."
          />
        </div>
      )}

      {newSessionOpen && (
        <NewSessionModal
          campaignId={campaign.id}
          onClose={() => setNewSessionOpen(false)}
        />
      )}
    </div>
  );
}
