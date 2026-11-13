// LifeQuest Services — barrel export

export {
  supabase,
  getCurrentUser,
  getCurrentSession,
  signInWithEmail,
  signUpWithEmail,
  signOut,
  isSyncAvailable,
} from './supabase';

export {
  syncDatabase,
  getLastSyncAt,
  getSyncStatus,
} from './SyncEngine';
export type { SyncResult } from './SyncEngine';

export {
  uploadPendingAttachments,
  deleteRemoteAttachment,
} from './DiaryAttachmentSync';
