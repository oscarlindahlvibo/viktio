import { supabase } from '@/lib/supabase/client';

const MAX_SIDE = 800;

/** Shrinks a camera photo to at most 800 px and encodes it as WebP (JPEG where WebP encoding is missing). */
export async function compressFoodImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kunde inte läsa bilden');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const encode = (type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await encode('image/webp', 0.8);
  const blob = webp?.type === 'image/webp' ? webp : await encode('image/jpeg', 0.82);
  if (!blob) throw new Error('Kunde inte läsa bilden');
  if (blob.size > 1024 * 1024) throw new Error('Bilden är för stor. Försök med en annan bild.');
  return blob;
}

/** Uploads to the user's own folder in the shared food-images bucket and returns the public URL. */
export async function uploadFoodImage(userId: string, foodId: string, blob: Blob): Promise<string> {
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/${foodId}.${ext}`;
  const { error } = await supabase.storage.from('food-images').upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) throw new Error('Kunde inte ladda upp bilden. Försök igen eller spara utan bild.');
  return supabase.storage.from('food-images').getPublicUrl(path).data.publicUrl;
}
