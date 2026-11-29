import { useLiveQuery } from 'dexie-react-hooks';
import {
  Database,
  Monitor,
  Moon,
  Sun,
  SunMedium,
  Type,
  BookMarked,
} from 'lucide-react';
import { db } from '../db/database';
import { isWakeLockSupported } from '../hooks/useWakeLock';
import { useSettingsStore } from '../store/useSettingsStore';
import { useUiStore } from '../store/useUiStore';
import type { AppSettings, Ruleset } from '../types/models';

export function SettingsPage() {
  const { theme, wakeLockMode, scriptFontSize, defaultRuleset, updateSettings } =
    useSettingsStore();
  const wakeLockActive = useUiStore((s) => s.wakeLockActive);
  const wakeLockSupported = isWakeLockSupported();

  const stats = useLiveQuery(async () => {
    const [campaigns, sessions, cards, rulePacks] = await Promise.all([
      db.campaigns.count(),
      db.sessions.count(),
      db.cards.count(),
      db.rulePacks.count(),
    ]);
    return { campaigns, sessions, cards, rulePacks };
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Nastavení</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Přizpůsobení vzhledu, chování na tabletu a lokálních dat aplikace.
        </p>
      </div>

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

        {/* Výchozí edice */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2 text-sm font-bold">
            <BookMarked className="h-4 w-4 text-amber-600" />
            <h2>Výchozí edice pro nové kampaně</h2>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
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
        </section>

        {/* Lokální data & zálohy */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Database className="h-4 w-4 text-amber-600" />
            <h2>Lokální databáze &amp; Zálohy</h2>
          </div>

          {stats && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Kampaně', stats.campaigns],
                ['Sessions', stats.sessions],
                ['Karty', stats.cards],
                ['Rule Packs', stats.rulePacks],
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

          <p className="mt-4 text-xs text-stone-400">
            Import SRD 2014 balíčku (Milník 5) a Export/Import zálohy přes
            Google Disk (Milník 6) přibudou přímo do této sekce.
          </p>
        </section>
      </div>
    </div>
  );
}
