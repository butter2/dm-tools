import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookMarked,
  Check,
  Database,
  DownloadCloud,
  Loader2,
  Monitor,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  SunMedium,
  Trash2,
  Type,
} from 'lucide-react';
import { db } from '../db/database';
import {
  hardResetDatabase,
  importBundledSrd2014,
  resetDefaultDmScreenPins,
} from '../db/rulePackService';
import { isWakeLockSupported } from '../hooks/useWakeLock';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUiStore } from '../store/useUiStore';
import type { AppSettings, Ruleset } from '../types/models';

export function SettingsPage() {
  const { theme, wakeLockMode, scriptFontSize, defaultRuleset, updateSettings } =
    useSettingsStore();
  const wakeLockActive = useUiStore((s) => s.wakeLockActive);
  const wakeLockSupported = isWakeLockSupported();

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);

  const stats = useLiveQuery(async () => {
    const [campaigns, sessions, cards, rulePacks, pins] = await Promise.all([
      db.campaigns.count(),
      db.sessions.count(),
      db.cards.toArray(),
      db.rulePacks.toArray(),
      db.dmScreenPins.count(),
    ]);
    const visibleCards = cards.filter((c) => !c.hiddenInCatalog).length;
    const customCards = cards.filter((c) => !c.isSystem).length;
    return {
      campaigns,
      sessions,
      visibleCards,
      totalCards: cards.length,
      customCards,
      rulePacks,
      pins,
    };
  }, []);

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
    const ok = window.confirm(
      'Obnovit výchozí rozložení DM Screenu (12 základních 5e 2014 taháků)? Tvé vlastní připnuté karty se odepnou.',
    );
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
    const first = window.confirm(
      'POZOR: Opravdu smazat CELOU lokální databázi (včetně všech kampaní, sessions a vlastních karet)?',
    );
    if (!first) return;
    const second = window.confirm(
      'Tato akce je nevratná (pokud nemáš zálohu). Opravdu pokračovat?',
    );
    if (!second) return;

    setBusyAction('reset');
    setFeedback(null);
    try {
      await hardResetDatabase();
      const res = await importBundledSrd2014({ resetDmScreenPins: true });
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

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Nastavení</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Přizpůsobení vzhledu, chování na tabletu, SRD balíčků a lokálních dat.
        </p>
      </div>

      {feedback && (
        <div
          className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
            feedback.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
          }`}
        >
          {feedback.kind === 'ok' && <Check className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="mt-6 space-y-5">
        {/* Vzhled */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Sun className="h-4 w-4 text-amber-600" />
            <h2>Vzhled aplikace</h2>
          </div>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Světlý režim má teplý papírový podklad, tmavý režim šetří oči při
            večerní session.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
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

        {/* Velikost písma scénáře */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Type className="h-4 w-4 text-amber-600" />
            <h2>Velikost písma scénáře (čtecí režim)</h2>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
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
                onClick={() => updateSettings({ scriptFontSize: value })}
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

        {/* Nevypínání displeje (Screen Wake Lock) */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <SunMedium className="h-4 w-4 text-amber-600" />
              <h2>Nevypínat displej (Screen Wake Lock)</h2>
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

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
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

        {/* Pravidla & SRD Rule Packs */}
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2 text-sm font-bold">
            <BookMarked className="h-4 w-4 text-amber-600" />
            <h2>Pravidla &amp; SRD balíčky</h2>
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
                  onClick={() => updateSettings({ defaultRuleset: value })}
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
              SRD 2014 používá pevná deterministická ID — reimport kdykoli
              bezpečně obnoví omylem smazané nebo poškozené SRD karty bez vlivu
              na tvoje kampaně, sessions a vlastní homebrew karty.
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

        {/* Lokální data & zálohy */}
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Database className="h-4 w-4 text-amber-600" />
            <h2>Lokální databáze &amp; Zálohy</h2>
          </div>

          {stats && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <p className="text-xs text-stone-400">
              Export / Import zálohy `.dmtools.json` přes Google Disk přibude v
              Milníku 6.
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
      </div>
    </div>
  );
}
