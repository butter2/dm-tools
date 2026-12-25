import { db } from './database';
import type { MediaAsset } from '../types/models';

const DEFAULT_MAX_DIMENSION = 1200;
const DEFAULT_QUALITY = 0.82;
const MAX_INPUT_BYTES = 20 * 1024 * 1024; // 20 MB limit pro vstupní soubor

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function loadImageElement(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Obrázek se nepodařilo načíst.'));
    };
    img.src = url;
  });
}

/**
 * Zkomprimuje a zmenší obrázek v prohlížeči (max 1200 px, WebP s JPEG fallbackem)
 * a vrátí připravený `MediaAsset` pro uložení do IndexedDB.
 */
export async function compressImageToMediaAsset(
  file: Blob,
  options?: {
    maxDimension?: number;
    quality?: number;
    fileName?: string;
  },
): Promise<MediaAsset> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vybraný soubor není obrázek.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Obrázek je příliš velký (maximum je 20 MB).');
  }

  const maxDim = options?.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const quality = options?.quality ?? DEFAULT_QUALITY;

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (srcWidth <= 0 || srcHeight <= 0) {
    throw new Error('Nepodařilo se přečíst rozměry obrázku.');
  }

  let targetWidth = srcWidth;
  let targetHeight = srcHeight;
  if (srcWidth > maxDim || srcHeight > maxDim) {
    const scale = Math.min(maxDim / srcWidth, maxDim / srcHeight);
    targetWidth = Math.max(1, Math.round(srcWidth * scale));
    targetHeight = Math.max(1, Math.round(srcHeight * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Prohlížeč nepodporuje zpracování obrázků (Canvas 2D).');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Zkusíme WebP (nejlepší poměr kvalita/velikost, zachová i průhlednost), jinak JPEG
  let mimeType = 'image/webp';
  let dataUrl = canvas.toDataURL('image/webp', quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    mimeType = 'image/jpeg';
    // Pro JPEG bez průhlednosti případně překreslíme bílým pozadím
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  const fileName =
    options?.fileName ?? (file instanceof File ? file.name : undefined);

  return {
    id: crypto.randomUUID(),
    dataUrl,
    mimeType,
    width: targetWidth,
    height: targetHeight,
    sizeBytes: estimateDataUrlBytes(dataUrl),
    fileName,
    createdAt: new Date().toISOString(),
  };
}

export async function saveMediaAsset(asset: MediaAsset): Promise<MediaAsset> {
  await db.media.put(asset);
  return asset;
}

/**
 * Smaže media záznam, pokud na něj neodkazuje žádná jiná karta (bezpečné u klonů).
 */
export async function deleteMediaIfUnused(
  mediaId: string | undefined,
  ignoreCardId?: string,
): Promise<void> {
  if (!mediaId) return;
  const cards = await db.cards.toArray();
  const stillUsed = cards.some(
    (c) => c.id !== ignoreCardId && c.imageId === mediaId,
  );
  if (!stillUsed) {
    await db.media.delete(mediaId);
  }
}

/**
 * Hromadně vyčistí osiřelá média, na která už neodkazuje žádná karta.
 */
export async function cleanupUnusedMedia(
  candidateMediaIds: Iterable<string>,
): Promise<void> {
  const uniqueIds = Array.from(new Set(candidateMediaIds)).filter(Boolean);
  if (uniqueIds.length === 0) return;

  const cards = await db.cards.toArray();
  const usedIds = new Set<string>();
  for (const c of cards) {
    if (c.imageId) usedIds.add(c.imageId);
  }

  const toDelete = uniqueIds.filter((id) => !usedIds.has(id));
  if (toDelete.length > 0) {
    await db.media.bulkDelete(toDelete);
  }
}
