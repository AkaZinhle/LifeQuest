import { Model } from '@nozbe/watermelondb';
import { field, date, readonly, relation, children } from '@nozbe/watermelondb/decorators';
import type { Query } from '@nozbe/watermelondb';
import type DiaryFolder from './DiaryFolder';
import type DiaryAttachment from './DiaryAttachment';

export default class DiaryEntry extends Model {
  static table = 'diary_entries';

  static associations = {
    diary_folders:      { type: 'belongs_to' as const, key: 'folder_id' },
    diary_attachments:  { type: 'has_many' as const, foreignKey: 'entry_id' },
  };

  @field('folder_id')    folderId!: string;
  /** YYYY-MM-DD. For journal folders this is the day being journaled. */
  @field('entry_date')   entryDate!: string;
  @field('title')        title!: string;
  /**
   * Rich-text body serialized as JSON string (Plate/TipTap document format).
   * Parse with JSON.parse before passing to the editor component.
   * Empty string = blank entry.
   */
  @field('body_json')    bodyJson!: string;

  /** 🔒 PREMIUM: voice note support */
  @field('has_voice_note')  hasVoiceNote!: boolean;
  @field('voice_note_uri')  voiceNoteUri!: string;

  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at')           updatedAt!: Date;

  @relation('diary_folders', 'folder_id')  folder!: DiaryFolder;
  @children('diary_attachments')           attachments!: Query<DiaryAttachment>;

  get isEmpty(): boolean {
    return this.bodyJson.length === 0 || this.bodyJson === '{}';
  }

  get parsedBody(): object | null {
    if (this.isEmpty) return null;
    try {
      return JSON.parse(this.bodyJson);
    } catch {
      return null;
    }
  }
}
