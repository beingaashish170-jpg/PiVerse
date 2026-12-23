/** Largest photo the server accepts (server/src/routes/authRoutes.ts). */
export const PHOTO_MAX_BYTES = 64 * 1024;

/**
 * Centre-crops an image file to a square, scales it to `size` px and returns a JPEG data URL under 64 KB.
 * Runs entirely in the browser; the original file is never uploaded.
 */
export async function squareJpeg(file: File, size = 256): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('not-image');
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('no-canvas');
  g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  img.close();
  for (const q of [0.86, 0.75, 0.6, 0.45]) {
    const url = canvas.toDataURL('image/jpeg', q);
    if (bytesOf(url) <= PHOTO_MAX_BYTES) return url;
  }
  throw new Error('too-big');
}

/** Decoded size of a base64 data URL. */
export const bytesOf = (dataUrl: string) => Math.floor((dataUrl.length - dataUrl.indexOf(',') - 1) * 3 / 4);

export const toBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();
