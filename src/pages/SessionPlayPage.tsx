import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { db } from '../db/database';
import { updateSession } from '../db/repositories';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTableStore } from '../store/useTableStore';
import type { RichTextDoc } from '../types/models';
import { extractPlainTextFromRichDoc } from '../components/cards/cardMeta';
import { RichTextViewer } from '../components/editor/RichTextViewer';
import { ActiveTray } from '../components/floating/ActiveTray';
import { FloatingCardLayer } from '../components/floating/FloatingCardLayer';

const FONT_SIZE_CLASS = {
  sm: 'text-sm leading-relaxed',
  md: 'text-base leading-relaxed',
  lg: 'text-lg leading-loose',
} as const;

export function SessionPlayPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const scriptFontSize = useSettingsStore((s) => s.scriptFontSize);

  const setActiveSession = useTableStore((s) => s.setActiveSession);
  const openCard = useTableStore((s) => s.openCard);
  const closeUnpinned = useTableStore((s) => s.closeUnpinned);

  useEffect(() => {
    setActiveSession(sessionId ?? null);
    return () => setActiveSession(null);
  }, [sessionId, setActiveSession]);

  const session = useLiveQuery(
    () => (sessionId ? db.sessions.get(sessionId) : undefined),
    [sessionId],
  );

  if (session === undefined) {
    return (
      <div className="p-8 text-center text-sm text-stone-500">
        Načítám session…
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

  const isEmpty = !extractPlainTextFromRichDoc(session.content).trim();

  const handleCheckboxToggle = async (nextDoc: RichTextDoc) => {
    await updateSession(session.id, {
      content: nextDoc,
      plainText: extractPlainTextFromRichDoc(nextDoc),
    });
  };

  return (
    <div className="relative flex min-h-[calc(100vh-3.5rem)]">
      {/* Hlavní plátno — „papír se scénářem“; tap mimo zavře nepřipnutý náhled */}
      <article
        onClick={() => closeUnpinned()}
        className="flex-1 px-4 py-6 sm:px-8 sm:py-8"
      >
        <div className="mx-auto max-w-3xl rounded-2xl border border-stone-200/80 bg-[var(--paper-surface)] p-6 shadow-xs dark:border-stone-800 sm:p-10">
          <header className="border-b border-stone-200 pb-4 dark:border-stone-800">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Session #{session.order}
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {session.title}
            </h1>
            {session.summary && (
              <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                {session.summary}
              </p>
            )}
          </header>

          <div className="mt-6">
            {isEmpty ? (
              <p className="italic text-stone-400">
                Scénář je zatím prázdný. Otevři ho ikonou tužky ze seznamu
                sessions a napiš poznámky k sezení.
              </p>
            ) : (
              <RichTextViewer
                content={session.content}
                className={FONT_SIZE_CLASS[scriptFontSize]}
                onCardClick={(cardId) => openCard(cardId)}
                onContentChange={(nextDoc) => void handleCheckboxToggle(nextDoc)}
              />
            )}
          </div>
        </div>
      </article>

      {/* Pravý proužek „Na stole“ */}
      <ActiveTray sessionId={session.id} />

      {/* Plovoucí karty nad scénářem (žijí pouze na této obrazovce session) */}
      <FloatingCardLayer />
    </div>
  );
}
