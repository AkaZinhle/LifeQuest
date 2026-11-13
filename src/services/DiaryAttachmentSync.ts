import * as FileSystem from 'expo-file-system';
import { Q } from '@nozbe/watermelondb';
import { database, collections } from '../db';
import { supabase, getCurrentUser } from './supabase';

// ─── Constants ────────────────────────────────────────────────────────────────
const BUCKET = 'diary-attachments';

/**
 * uploadPendingAttachments
 *
 * Finds all DiaryAttachment rows where remote_url is empty (upload pending)
 * and uploads them to Supabase Storage one by one.
 *
 * Called:
 *   - After syncDatabase() completes (to catch newly synced attachments)
 *   - Whenever a new attachment is added locally
 *   - On app foreground if there are pending uploads
 *
 * Design decisions:
 *   - Upload is intentionally sequential (not parallel) to avoid saturating
 *     mobile data connections.
 *   - Each upload writes remote_url back to WatermelonDB immediately,
 *     so the attachment is usable on other devices after the next sync.
 *   - If upload fails, we silently skip and retry next cycle. The local_uri
 *     keeps the image visible on this device in the meantime.
 */
export async function uploadPendingAttachments(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  // Fetch attachments that haven't been uploaded yet
  const pending = await collections.diaryAttachments
    .query(Q.where('remote_url', ''))
    .fetch();

  if (pending.length === 0) return;

  for (const attachment of pending) {
    try {
      await uploadAttachment(attachment.id, attachment.localUri, attachment.mimeType, user.id);
    } catch (err) {
      // Log and continue — don't block other uploads
      console.warn(`[AttachmentSync] Failed to upload ${attachment.id}:`, err);
    }
  }
}

/**
 * uploadAttachment
 *
 * Uploads a single image from a local URI to Supabase Storage,
 * then writes the resulting public URL back to the DB row.
 *
 * Storage path convention: {user_id}/{attachment_id}.{ext}
 * This ensures each user's files are isolated and RLS can be
 * scoped to the path prefix.
 */
async function uploadAttachment(
  attachmentId: string,
  localUri:     string,
  mimeType:     string,
  userId:       string,
): Promise<void> {
  const ext  = mimeType.split('/')[1] ?? 'jpg';
  const path = `${userId}/${attachmentId}.${ext}`;

  // Read file as base64
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Convert base64 string to ArrayBuffer for Supabase upload
  const arrayBuffer = base64ToArrayBuffer(base64);

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, arrayBuffer, {
      contentType: mimeType,
      upsert:      true,   // Re-upload if already exists (idempotent)
    });

  if (uploadError) throw uploadError;

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(path);

  // Write remote_url back to WatermelonDB
  await database.write(async () => {
    const row = await collections.diaryAttachments.find(attachmentId);
    await row.update((a) => { a.remoteUrl = publicUrl; });
  });
}

/**
 * deleteRemoteAttachment
 *
 * Removes an image from Supabase Storage when its diary_attachment row
 * is deleted. Call this alongside the WatermelonDB destroyPermanently().
 */
export async function deleteRemoteAttachment(
  attachmentId: string,
  mimeType:     string,
  userId:       string,
): Promise<void> {
  const ext  = mimeType.split('/')[1] ?? 'jpg';
  const path = `${userId}/${attachmentId}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .remove([path]);

  if (error) {
    console.warn(`[AttachmentSync] Failed to delete remote ${path}:`, error.message);
  }
}

// ─── Utility ──────────────────────────────────────────────────────────────────
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryStr = atob(base64);
  const bytes     = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes.buffer;
}
