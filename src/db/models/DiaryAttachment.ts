import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation } from '@nozbe/watermelondb/decorators';
import type DiaryEntry from './DiaryEntry';

export default class DiaryAttachment extends Model {
  static table = 'diary_attachments';

  static associations = {
    diary_entries: { type: 'belongs_to' as const, key: 'entry_id' },
  };

  @field('entry_id')    entryId!: string;
  /**
   * local_uri: always populated immediately on attach (Expo ImagePicker URI).
   * This is the source of truth for rendering while waiting for cloud upload.
   */
  @field('local_uri')   localUri!: string;
  /**
   * remote_url: populated after successful Supabase Storage upload.
   * Empty string = upload pending or sync disabled.
   */
  @field('remote_url')  remoteUrl!: string;
  /** e.g. 'image/jpeg', 'image/png', 'image/heic' */
  @field('mime_type')   mimeType!: string;
  @field('sort_order')  sortOrder!: number;

  @readonly @date('created_at') createdAt!: Date;

  @relation('diary_entries', 'entry_id') entry!: DiaryEntry;

  /** True if the image has been uploaded to cloud storage. */
  get isSynced(): boolean {
    return this.remoteUrl.length > 0;
  }

  /**
   * Returns the best available URI for rendering:
   * prefers the local file (instant) over remote URL.
   */
  get displayUri(): string {
    return this.localUri || this.remoteUrl;
  }
}
