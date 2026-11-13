import { Database } from '@nozbe/watermelondb';
import SQLiteAdapter from '@nozbe/watermelondb/adapters/sqlite';

import schema from './schema';
import migrations from './migrations/v1';

// Models
import UserProfile    from './models/UserProfile';
import XpTransaction  from './models/XpTransaction';
import TodoList       from './models/TodoList';
import Todo           from './models/Todo';
import Habit          from './models/Habit';
import HabitLog       from './models/HabitLog';
import DayPlanEvent   from './models/DayPlanEvent';
import CalendarLayer  from './models/CalendarLayer';
import CalendarEvent  from './models/CalendarEvent';
import DiaryFolder    from './models/DiaryFolder';
import DiaryEntry     from './models/DiaryEntry';
import DiaryAttachment from './models/DiaryAttachment';
import AvatarConfig   from './models/AvatarConfig';
import ShopItem       from './models/ShopItem';
import ShopPurchase   from './models/ShopPurchase';

const adapter = new SQLiteAdapter({
  schema,
  migrations,
  /**
   * jsi: false avoids JSI initialization issues in development builds
   * while using the standard SQLite bridge.
   */
  jsi: false,
  onSetUpError: (error) => {
    // Surface DB setup errors to Sentry / crash reporter in production
    console.error('[LifeQuest DB] Setup error:', error);
  },
});

export const database = new Database({
  adapter,
  modelClasses: [
    UserProfile,
    XpTransaction,
    TodoList,
    Todo,
    Habit,
    HabitLog,
    DayPlanEvent,
    CalendarLayer,
    CalendarEvent,
    DiaryFolder,
    DiaryEntry,
    DiaryAttachment,
    AvatarConfig,
    ShopItem,
    ShopPurchase,
  ],
});

// ── Convenience collection accessors ──────────────────────────────────────────
// Use these instead of `database.get('table_name')` throughout the app for type safety.

export const collections = {
  userProfile:     database.get<UserProfile>('user_profile'),
  xpTransactions:  database.get<XpTransaction>('xp_transactions'),
  todoLists:       database.get<TodoList>('todo_lists'),
  todos:           database.get<Todo>('todos'),
  habits:          database.get<Habit>('habits'),
  habitLogs:       database.get<HabitLog>('habit_logs'),
  dayPlanEvents:   database.get<DayPlanEvent>('day_plan_events'),
  calendarLayers:  database.get<CalendarLayer>('calendar_layers'),
  calendarEvents:  database.get<CalendarEvent>('calendar_events'),
  diaryFolders:    database.get<DiaryFolder>('diary_folders'),
  diaryEntries:    database.get<DiaryEntry>('diary_entries'),
  diaryAttachments: database.get<DiaryAttachment>('diary_attachments'),
  avatarConfig:    database.get<AvatarConfig>('avatar_config'),
  shopItems:       database.get<ShopItem>('shop_items'),
  shopPurchases:   database.get<ShopPurchase>('shop_purchases'),
} as const;

export default database;
