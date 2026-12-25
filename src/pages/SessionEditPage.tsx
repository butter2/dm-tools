import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Check, Loader2, Play, Save, Trash2 } from 'lucide-react';
import { db } from '../db/database';
import { deleteSession, updateSession } from '../db/repositories';
import { confirmDialog } from '../store/useConfirmStore';
import type { RichTextDoc } from '../types/models';
import { extractPlainTextFromRichDoc } from '../components/cards/cardMeta';
import { RichTextEditor } from '../components/editor/RichTextEditor';

export function SessionEditPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const data = useLiveQuery(async () => {
    if (!sessionId) return null;
    const session = await db.sessions.get(sessionId);
    if (!session) return { session: null, campaign: undefined };
    const campaign = await db.campaigns.get(session.campaignId);
    return { session, campaign };
  }, [sessionId]);

  const session = data?.session;
  const campaign = data?.campaign;

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState<RichTextDoc | null>(null);
  const [initializedId, setInitializedId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');

  const draftRef = useRef({ title: '', summary: '', content: null as RichTextDoc | null });
  draftRef.current = { title, summary, content };

  useEffect(() => {
    if (session && initializedId !== session.id) {
      setTitle(session.title);
      setSummary(session.summary ?? '');
      setContent(session.content);
      setInitializedId(session.id);
      setSaveStatus('idle');
    }
  }, [session, initializedId]);

  const persist = useCallback(async () => {
    if (!session || !draftRef.current.content) return;
    setSaveStatus('saving');
    const nextContent = draftRef.current.content;
    await updateSession(session.id, {
      title: draftRef.current.title.trim() || session.title,
      summary: draftRef.current.summary,
      content: nextContent,
      plainText: extractPlainTextFromRichDoc(nextContent),
    });
    setSaveStatus('saved');
  }, [session]);

  // Debounced autosave při psaní (800 ms)
  useEffect(() => {
    if (saveStatus !== 'dirty') return;
    const timer = window.setTimeout(() => {
      void persist();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [saveStatus, title, summary, content, persist]);

  // Klávesová zkratka Ctrl+S pro okamžité uložení
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persist();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [persist]);

  if (data === undefined) {
    return (
      <div className="p-8 text-center text-sm text-stone-500">
        Načítám editor session…
      </div>
    );
  }

  if (!session || !content) {
    return (
      <div className="p-12 text-center">
        <p className="text-stone-600 dark:text-stone-400">
          Session nebyla nalezena.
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

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: `Smazat session „${session.title}“?`,
      description: 'Celý scénář této session bude trvale odstraněn.',
      confirmLabel: 'Smazat session',
      variant: 'danger',
    });
    if (!ok) return;
    await deleteSession(session.id);
    navigate(`/campaigns/${session.campaignId}`, { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/campaigns/${session.campaignId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-amber-700 dark:text-stone-400 dark:hover:text-amber-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Zpět na seznam sessions
        </Link>

        <div className="flex items-center gap-2">
          <span className="text-xs text-stone-400">
            {saveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Ukládám…
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Uloženo
              </span>
            )}
            {saveStatus === 'dirty' && 'Neuložené změny…'}
          </span>

          <button
            type="button"
            onClick={() => void persist()}
            className="flex h-10 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            <Save className="h-4 w-4" />
            <span>Uložit</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await persist();
              navigate(`/sessions/${session.id}`);
            }}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Play className="h-4 w-4" />
            <span>Otevřít ke hře</span>
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-400">
              Název session
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setSaveStatus('dirty');
              }}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2 text-base font-bold outline-none focus:border-amber-500 focus:bg-white dark:border-stone-700 dark:bg-stone-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-400">
              Stručné shrnutí
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setSaveStatus('dirty');
              }}
              placeholder="Krátký 1-řádkový popisek pro seznam sessions"
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:bg-white dark:border-stone-700 dark:bg-stone-950"
            />
          </div>
        </div>

        {/* TipTap WYSIWYG editor scénáře */}
        <RichTextEditor
          key={session.id}
          content={content}
          campaignId={session.campaignId}
          campaignRuleset={campaign?.ruleset}
          onChange={(nextDoc) => {
            setContent(nextDoc);
            setSaveStatus('dirty');
          }}
          onCardClick={async (cardId) => {
            await persist();
            navigate(`/cards/${cardId}`, {
              state: {
                from: {
                  pathname: `/sessions/${session.id}/edit`,
                  label: `Zpět do editoru: ${session.title}`,
                  canGoBack: true,
                },
              },
            });
          }}
        />

        {/* Nebezpečná zóna: smazání session */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-3.5 dark:border-stone-800 dark:bg-stone-900">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Smazání session trvale odstraní celý tento scénář.
          </p>
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 dark:hover:bg-red-950/60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Smazat session</span>
          </button>
        </div>
      </div>
    </div>
  );
}
