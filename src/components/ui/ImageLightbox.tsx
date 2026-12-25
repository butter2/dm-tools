import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useLightboxStore } from '../../store/useLightboxStore';

export function ImageLightbox() {
  const image = useLightboxStore((s) => s.image);
  const close = useLightboxStore((s) => s.close);

  useEffect(() => {
    if (!image) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [image, close]);

  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex flex-col items-center justify-center bg-stone-950/90 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={image.title ?? 'Náhled obrázku'}
      onClick={close}
    >
      {/* Horní lišta s názvem a zavřením */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-3 flex w-full max-w-5xl items-center justify-between gap-3 text-white"
      >
        <div className="min-w-0">
          {image.title && (
            <div className="truncate text-sm font-bold sm:text-base">
              {image.title}
            </div>
          )}
          {image.subtitle && (
            <div className="truncate text-xs text-stone-400">
              {image.subtitle}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Zavřít náhled"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Samotný obrázek */}
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <img
          src={image.src}
          alt={image.title ?? ''}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[84vh] max-w-[94vw] rounded-xl object-contain shadow-2xl"
        />
      </div>
    </div>
  );
}
