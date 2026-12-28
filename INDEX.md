# Codebase Index — LifeQuest

This index provides a structured overview of the `lifequest` repository for rapid agent navigation and maintenance.

## Core Directories

### `/src` — The Heart of the Application
The main source code directory, organized by concern.

#### `/src/components` — React UI Components
Organized by functional domain.
- `/dashboard` — Main app screens (Home, Todo Widgets).
- `/diary` — Journaling/Journaling-calendar logic, editing, folder management.
  - `DiaryScreen.tsx` — Layered full-page navigation: Folders → Calendar (journal) / Notes (other folders) → Entry, each layer with a back button. `EntryEditor.tsx` renders the Entry layer and accepts `onBack`.
- `/gamification` — XP tracking, streaks, leveling logic.
- `/habits` — Habit tracking and visualization. `HabitsScreen.tsx` uses `ReorderableList` for hold-and-drag reordering and `ItemActionSheet` for the long-press menu (Complete yesterday, Edit, Reorder, Delete).
- `/shop` — In-app purchases, reward shop, reward management.
- `/todos` — Task/Todo management and detailed quest panels. `TodosScreen.tsx` uses the same long-press menu (Edit, Reorder, Delete) and hold-and-drag reordering; order is stored in `todos.sort_order`.
- `/ui` — Reusable shared UI components (buttons, icons, modal shells, etc.). `ReorderableList.tsx` handles long-press drag reorder; `ItemActionSheet.tsx` is the long-press action menu.

#### `/src/db` — WatermelonDB Data Layer
- `index.ts` — Database instance initialization and collection mapping.
- `schema.ts` — The source of truth for the app's local database schema.
- `/models` — ORM Models for WatermelonDB.
- `/migrations` — Database version migrations.

#### `/src/services` — External Integration & Sync
- `supabase.ts` — Supabase Auth and Client singleton (Cloud Database).
- `SyncEngine.ts` — Coordinates local-to-cloud synchronization.
- `revenuecat.ts` — Subscription and entitlement handling.
- `DiaryAttachmentSync.ts` — Specific logic for uploading journal images.

#### `/src/hooks` — React Custom Hooks
- Business logic for various modules (e.g., `useDiary.ts`, `useTodos.ts`, `useSubscription.ts`).

#### `/src/store` — State Management (Zustand)
- `useUserStore.ts` — User profile, settings, and subscription state.
- `useThemeStore.ts` — App styling and theme switching.
- `StoreProvider.tsx` — Root provider for application global stores.

### `/app` — Expo Router Entry Points
The top-level Expo Router entry structure.

## Quick Reference
- **Bug Reports:** If journaling/typing issues occur, start investigating in `EntryEditor.tsx` and `useDiary.ts`.
- **Database/Sync:** Always consult `src/db/schema.ts` for field definitions and `src/services/SyncEngine.ts` for sync flows.
- **Subscriptions/IAP:** RevenueCat integration happens in `src/services/revenuecat.ts`.
