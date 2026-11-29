import { Layers } from 'lucide-react';

export function CardsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Karty &amp; Pravidla</h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Globální knihovna karet — pravidla, spelly, bestiář, itemy a vlastní homebrew.
        </p>
      </div>

      <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center dark:border-stone-700 dark:bg-stone-900/40">
        <Layers className="mx-auto h-9 w-9 text-amber-600/80" />
        <h2 className="mt-3 text-base font-semibold">
          Seznam karet a plnohodnotný editor karet
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-stone-500 dark:text-stone-400">
          Tato obrazovka (včetně filtrů podle typu karty, detailu a vlastního
          editoru pro pravidla, spelly i D&amp;D 5e stat blocky) je na řadě hned
          v Milníku 2.
        </p>
      </div>
    </div>
  );
}
