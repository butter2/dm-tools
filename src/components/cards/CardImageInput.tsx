import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ImagePlus,
  Loader2,
  Maximize2,
  Trash2,
  Upload,
} from 'lucide-react';
import { db } from '../../db/database';
import { formatBytes } from '../../db/backupService';
import { compressImageToMediaAsset } from '../../db/mediaService';
import { openImageLightbox } from '../../store/useLightboxStore';
import type { MediaAsset } from '../../types/models';

interface CardImageInputProps {
  /** Existující uložené imageId na kartě (pokud se nemění) */
  existingImageId?: string;
  /** Nově připravený, zatím neuložený obrázek v editoru */
  pendingMedia: MediaAsset | null;
  /** True, pokud uživatel stávající obrázek odebral */
  removed: boolean;
  cardTitle?: string;
  onSelectPending: (asset: MediaAsset) => void;
  onRemove: () => void;
}

export function CardImageInput({
  existingImageId,
  pendingMedia,
  removed,
  cardTitle,
  onSelectPending,
  onRemove,
}: CardImageInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const savedMedia = useLiveQuery(
    () =>
      !removed && !pendingMedia && existingImageId
        ? db.media.get(existingImageId)
        : undefined,
    [existingImageId, pendingMedia, removed],
  );

  const activeMedia = pendingMedia ?? (removed ? undefined : savedMedia);

  const processFile = async (blob: Blob, fileName?: string) => {
    setProcessing(true);
    setError(null);
    try {
      const asset = await compressImageToMediaAsset(blob, { fileName });
      onSelectPending(asset);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Obrázek se nepodařilo zpracovat.',
      );
    } finally {
      setProcessing(false);
    }
  };

  // Podpora Ctrl+V ze schránky kdekoli v editoru karty (jen pokud schránka obsahuje obrázek)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void processFile(blob, blob.name || 'vlozeny-obrazek');
          }
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void processFile(file, file.name);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void processFile(file, file.name);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
          Obrázek karty{' '}
          <span className="font-normal text-stone-400">
            (volitelné — portrét, mapa, ilustrace)
          </span>
        </label>
        {activeMedia && (
          <span className="text-[11px] text-stone-400">
            {activeMedia.width} × {activeMedia.height} px ·{' '}
            {formatBytes(activeMedia.sizeBytes)}
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {activeMedia ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col gap-3 rounded-xl border p-3 transition sm:flex-row sm:items-center ${
            dragging
              ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30'
              : 'border-stone-200 bg-stone-50/70 dark:border-stone-800 dark:bg-stone-950/40'
          }`}
        >
          <button
            type="button"
            onClick={() =>
              openImageLightbox({
                src: activeMedia.dataUrl,
                title: cardTitle || activeMedia.fileName || 'Obrázek karty',
                subtitle: `${activeMedia.width} × ${activeMedia.height} px`,
              })
            }
            className="group relative h-28 w-full shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900 sm:w-40"
          >
            <img
              src={activeMedia.dataUrl}
              alt={cardTitle || 'Náhled obrázku'}
              className="h-full w-full object-cover transition group-hover:scale-[1.03]"
            />
            <span className="absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-stone-950/70 text-white opacity-80 transition group-hover:opacity-100">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
          </button>

          <div className="flex flex-1 flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              {processing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>Změnit obrázek</span>
            </button>

            <button
              type="button"
              disabled={processing}
              onClick={onRemove}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Odebrat</span>
            </button>

            <p className="w-full text-[11px] text-stone-400">
              Nový obrázek můžeš také přetáhnout sem nebo vložit přes{' '}
              <kbd className="rounded border border-stone-300 px-1 py-0.5 text-[10px] dark:border-stone-700">
                Ctrl+V
              </kbd>
              .
            </p>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => !processing && fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition ${
            dragging
              ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/30'
              : 'border-stone-300 bg-stone-50/60 hover:border-amber-400 hover:bg-amber-50/30 dark:border-stone-700 dark:bg-stone-950/40 dark:hover:border-amber-600/70'
          }`}
        >
          {processing ? (
            <Loader2 className="h-6 w-6 animate-spin text-amber-600" />
          ) : (
            <ImagePlus className="h-6 w-6 text-stone-400" />
          )}
          <div className="text-xs font-semibold text-stone-700 dark:text-stone-300">
            {processing
              ? 'Komprimuji obrázek…'
              : 'Klikni pro výběr obrázku, přetáhni soubor nebo vlož Ctrl+V'}
          </div>
          <div className="text-[11px] text-stone-400">
            Automaticky se zmenší (max 1200 px, WebP) pro rychlý offline chod a
            malé zálohy.
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
