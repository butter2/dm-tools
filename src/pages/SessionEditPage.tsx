import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Check, Play, Save } from 'lucide-react';
import { db } from '../db/database';
import { createEmptyDoc, updateSession } from '../db/repositories';

export function SessionEditPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const session = useLiveQuery(
    () => (sessionId ? db.sessions.get(sessionId) : undefined),
    [sessionId],
  );

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [plainText, setPlainText] = useState('');
  const [initializedId, setInitializedId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (session && initializedId !== session.id) {
      setTitle(session.title);
      setSummary(session.summary ?? '');
      setPlainText(session.plainText);
      setInitializedId(session.id);
    }
  }, [session, initializedId]);

  if (session === undefined) {
    return (
      <div className="p-8 text-center text-sm text-stone-500">
        Načítám editor session…
      </div>
    );
  }

  if (!session) {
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

  const handleSave = async () => {
    await updateSession(session.id, {
      title: title.trim() || session.title,
      summary,
      plainText,
      content: createEmptyDoc(plainText),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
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
          <button
            type="button"
            onClick={() => void handleSave()}
            className="flex h-10 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            {savedNotice ? (
              <>
                <Check className="h-4 w-4" />
                <span>Uloženo</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Uložit</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={async () => {
              await handleSave();
              navigate(`/sessions/${session.id}`);
            }}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Play className="h-4 w-4" />
            <span>Otevřít ke hře</span>
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-400">
            Název session
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2.5 text-lg font-bold outline-none focus:border-amber-500 focus:bg-white dark:border-stone-700 dark:bg-stone-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-stone-400">
            Stručné shrnutí
          </label>
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Krátký 1-řádkový popisek pro seznam sessions"
            className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:bg-white dark:border-stone-700 dark:bg-stone-950"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-400">
              Scénář session
            </label>
            <span className="text-xs text-stone-400">
              TipTap WYSIWYG editor s @pilulkami přibude v Milníku 3
            </span>
          </div>
          <textarea
            rows={14}
            value={plainText}
            onChange={(e) => setPlainText(e.target.value)}
            placeholder="Piš osnovu session, klíčové scény, háčky…"
            className="w-full rounded-xl border border-stone-200 bg-stone-50/60 p-4 text-sm leading-relaxed outline-none focus:border-amber-500 focus:bg-white dark:border-stone-700 dark:bg-stone-950"
          />
        </div>
      </div>
    </div>
  );
}
