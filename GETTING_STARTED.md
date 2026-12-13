# LifeQuest — Getting Started Guide
## A Complete Beginner's Guide to Running, Testing & Building

---

## PART 1 — WHAT YOU NEED TO INSTALL FIRST

Before touching the code, install these tools on your computer.

### Step 1 · Node.js
Node is the JavaScript engine that runs everything.

1. Go to https://nodejs.org
2. Download the **LTS** version (the one that says "Recommended for most users")
3. Run the installer — click Next through everything
4. To verify it worked, open Terminal (Mac) or Command Prompt (Windows) and type:
   ```
   node --version
   ```
   You should see something like `v20.11.0`. If you do, you're good.

### Step 2 · Git (for version control)
1. Go to https://git-scm.com/downloads
2. Download and install for your OS
3. Verify: `git --version`

### Step 3 · Expo CLI (the tool that runs React Native apps)
In your terminal, type:
```bash
npm install -g expo-cli eas-cli
```
The `-g` means "install globally so I can use it anywhere".

### Step 4 · Device preview

This app uses native modules, including WatermelonDB's SQLite adapter, so it
cannot run in Expo Go. Use an EAS development or preview build on a device.
Installing an iOS build directly requires an Apple Developer Program membership;
see the iPhone instructions below.

### Step 5 · Optional but recommended: VS Code
The best free code editor. Download from https://code.visualstudio.com
Install the extensions: **React Native Tools**, **ESLint**, **TypeScript**.

---

## PART 2 — SETTING UP THE PROJECT

### Step 1 · Get the code
If you have the files as a folder already, skip to Step 2. If using git:
```bash
git clone YOUR_REPO_URL
cd lifequest
```

### Step 2 · Install all dependencies
This downloads all the libraries the app needs (~200MB). Run this once:
```bash
npm install
```
You'll see a lot of text scrolling. That's normal. Wait until it finishes.

> **If you see errors:** Try `npm install --legacy-peer-deps` instead.

### Step 3 · Create your environment file
The app needs secret keys for Supabase (cloud sync) and RevenueCat (payments).
For now, you can run without them — the app works in offline/free mode.

```bash
# Copy the example file
cp .env.example .env
```

You can leave the .env file as-is for now. Supabase sync and purchases will
simply be disabled until you add real keys (see Part 4 for that).

### Step 4 · Create placeholder assets
The app references image files that don't exist yet. Create a minimal set:
```bash
mkdir -p assets/avatar/base assets/avatar/hair assets/avatar/top
mkdir -p assets/avatar/bottom assets/avatar/shoes assets/avatar/glasses
mkdir -p assets/avatar/accessory
```

For now the avatar renders colored placeholders (this is intentional — 
swap in real pixel art sprites when your artist delivers them).

You'll also need placeholder app icon files. The simplest way:
```bash
# On Mac:
# Create a simple purple square as icon.png (any image editor works)
# For now, just copy any PNG and rename it:
cp node_modules/expo/assets/images/icon.png assets/icon.png
cp node_modules/expo/assets/images/icon.png assets/splash.png
cp node_modules/expo/assets/images/icon.png assets/favicon.png
cp node_modules/expo/assets/images/icon.png assets/adaptive-icon.png
cp node_modules/expo/assets/images/icon.png assets/notification-icon.png
```

---

## PART 3 — RUNNING THE APP

### The easiest way: Expo Go (no setup required)

```bash
npx expo start
```

This starts the development server. You'll see a QR code in the terminal.

1. Open the **Expo Go** app on your phone
2. **iPhone:** Use your phone camera to scan the QR code
3. **Android:** Tap "Scan QR Code" inside the Expo Go app

The app will load on your phone. Every time you save a file, it automatically
refreshes. This is called **hot reloading** — it's magic.

> **Tip:** Your phone and computer must be on the same WiFi network.

### Running on an iPhone Simulator (Mac only)

You need Xcode installed first (free from the Mac App Store, but it's 15GB):
1. Install Xcode from the Mac App Store
2. Open Xcode once to accept the license
3. Then run:
```bash
npx expo start --ios
```
A simulator window opens automatically.

### Running on an Android Emulator

1. Install Android Studio from https://developer.android.com/studio
2. Inside Android Studio: Tools → Device Manager → Create Device
3. Pick any Pixel phone model, download a system image, finish setup
4. Start the emulator (the play button next to the device)
5. Then run:
```bash
npx expo start --android
```

---

## PART 4 — SETTING UP OPTIONAL SERVICES

You can skip this section and the app will still run. These services add 
cloud sync, cross-device data, and paid subscriptions.

### Supabase (Cloud Sync — FREE tier available)

Supabase is like a free database in the cloud. Without it, all data stays 
on-device only. With it, data syncs across all your devices.

1. Go to https://app.supabase.com and create a free account
2. Click "New Project" → give it a name → choose a region close to you
3. Wait for it to spin up (~2 minutes)
4. Go to **Settings → API** in your Supabase dashboard
5. Copy **Project URL** and **anon public key**
6. Paste them into your `.env` file:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
   ```
7. Now run the database migrations. Go to Supabase → **SQL Editor** and paste 
   the contents of these files, then click Run:
   - `supabase/migrations/v1_initial_schema.sql`
   - `supabase/migrations/v2_helpers.sql`
   - `supabase/migrations/v3_todo_icons.sql`

That's it — cloud sync is now live.

### RevenueCat (Subscriptions — needed for premium features)

For development, you can test premium features without RevenueCat by 
setting in your `.env`:
```
EXPO_PUBLIC_DEV_UNLOCK_PREMIUM=true
```

When you're ready to actually charge users:
1. Create a free account at https://app.revenuecat.com
2. Create a new project → follow their iOS and Android setup guides
3. Add your app to App Store Connect / Google Play Console
4. Create products in each store that match the IDs in `src/services/revenuecat.ts`
5. Add the API keys to your `.env` file

RevenueCat has excellent documentation for each step.

---

## PART 5 — WHAT STILL NEEDS TO BE BUILT

Here's an honest list of what the codebase has vs. what's still missing before 
you could ship this to the App Store.

### ✅ FULLY BUILT (14 modules, 88 files, 17,800+ lines)
- Complete database schema with migrations
- All Zustand stores with async DB sync
- Theme system (4 themes, design tokens)
- Full To-Do module (lists, tasks, subtasks, stale detection)
- Cloud sync with Supabase (WatermelonDB synchronize protocol)
- Habit tracker (boolean, numeric, timer types with streaks)
- Day Plan with live timeline and drag-drop inbox
- XP / Gamification (level-up modal, rank system, XP ledger)
- Avatar system (layer compositor, wardrobe, coin unlocks)
- Reward Shop (custom rewards, coin transactions)
- Calendar (layer system, device sync, month grid)
- Diary & Notes (folders, journal nav, attachments, voice gate)
- Monetization (RevenueCat, PaywallScreen, PremiumGate)
- Dashboard (Hero card, habits strip, todos, day plan mini)

### 🔨 STILL NEEDS WORK (in order of priority)

**1. Pixel Art Assets (~2–4 weeks of art work)**
The `PixelAvatar` component is complete but uses colored placeholder squares.
You need actual 32×32 or 48×48 pixel art sprite sheets for each part.
Hire a pixel artist on Fiverr or Upwork (search "pixel art character sprite sheet").
Place PNG files in `assets/avatar/{category}/{part_id}.png` and swap the 
`DEV_LAYER_COLORS` block in `PixelAvatar.tsx` for actual `Image` sources.

**2. App Icon & Splash Screen**
Replace the placeholder files in `/assets/` with real branded artwork.
The icon needs to be exactly 1024×1024px for App Store submission.

**3. Onboarding Flow**
New users need a first-launch experience:
- Name entry (sets `displayName` in UserProfile)
- Permission requests (calendar, notifications) with friendly explanations
- A brief "What is LifeQuest?" walkthrough (3–4 slides)
- Create the first todo list and habit as part of onboarding
File to create: `app/(auth)/onboarding.tsx`

**4. Push Notifications**
The `expo-notifications` package is already installed. You need to:
- Schedule local notifications when a todo `reminder_at` fires
- Schedule habit reminders at a user-configured daily time
- Request permission on first habit/todo creation
File to create: `src/services/notifications.ts`

**5. Settings Screen**
Currently missing. Users need to be able to:
- Change display name
- Switch themes (the theme system is built, just needs a UI)
- Set default landing page
- Toggle sync on/off
- View subscription status (shows `SyncStatusBar` expanded view)
- Sign in / sign out of Supabase account
File to create: `src/components/settings/SettingsScreen.tsx`

**6. Rich Text Editor**
`EntryEditor.tsx` currently uses a plain `TextInput` for the diary body. 
The `body_json` column is designed for structured rich text. Integrate a 
proper editor like `react-native-rich-editor` or `@10play/tentap-editor` 
and serialize its output as JSON to `body_json`.

**7. Recurring Task Logic**
The `recurrenceRule` column stores iCal RRULE strings (e.g. `FREQ=DAILY`).
The UI to set it exists, but the actual logic to auto-create the next 
occurrence when a recurring todo is completed hasn't been written.
Add this to `useTodos.ts` in the `completeTodo` callback.

**8. Habit Recurrence Filtering**
Similar to above — habits have a `recurrenceRule` but the `useHabits` hook
doesn't yet filter out habits that aren't scheduled for today.
Add an `isScheduledToday(habit)` helper that parses the RRULE and checks
whether today's weekday is included.

**9. Export Feature (Premium)**
`useSubscription.ts` defines `export_data` as a premium feature.
Wire it up: generate a PDF or CSV of diary entries and habit stats using
`expo-print` (PDF) or a simple CSV string written with `expo-file-system`.

**10. Authentication UI**
`src/services/supabase.ts` has `signInWithEmail` / `signUpWithEmail` built.
You need a login/signup screen and the Supabase session to be established
before `initRevenueCat(userId)` is called.
File to create: `app/(auth)/login.tsx`

### 🚀 NICE TO HAVE (after first release)

- **Widgets** (iOS 14+ home screen widgets showing today's habits/todos via WidgetKit)
- **Apple Watch** companion app
- **Data export** to Notion, Obsidian, Google Sheets
- **Social features** — share streaks, compare with friends
- **AI coach** — integrate Claude API to give personalized suggestions based on habit/todo patterns
- **Backup & restore** — manual iCloud/Google Drive backup of the local DB

---

## PART 6 — BUILDING FOR IPHONE / THE APP STORE

When you're ready to ship, use **EAS Build** (Expo's cloud build service).
This compiles your code into a real iOS `.ipa` / Android `.aab` file.

### Setup
```bash
# Install EAS CLI
npm install -g eas-cli

# Log in to your Expo account (create one free at expo.dev)
eas login

# Initialize EAS in your project
eas build:configure
```

### Install a preview build on a registered iPhone

The `preview` EAS profile is configured for internal distribution. This produces
an install link and QR code for direct installation; it is not an Expo Go QR.
The configured iOS bundle identifier is `com.akazinhle.lifequest`. An iPhone
must first be registered to your Apple Developer team. Direct installation and
TestFlight both require an active, paid Apple Developer Program membership; a
free Apple ID alone cannot create these signed iOS builds.

```bash
npx eas-cli login
npx eas-cli device:create
npx eas-cli build --platform ios --profile preview
```

Follow the device-registration prompt on the iPhone. After the cloud build
finishes, open its EAS build page on the iPhone and scan the displayed QR code.
Direct installation requires an active Apple Developer Program membership and
the registered device's UDID in the provisioning profile.

### Build for testing (TestFlight)
```bash
# Create an App Store-signed build, then upload it to TestFlight
npx eas build --platform ios --profile production
npx eas submit --platform ios

# Android (generates APK for direct install)
eas build --platform android --profile preview
```

### Build for App Store submission
```bash
npx eas build --platform ios --profile production
npx eas submit --platform ios

# Android  
eas build --platform android --profile production
eas submit --platform android
```

EAS will walk you through Apple/Google credentials on first run.
Full guide: https://docs.expo.dev/build/introduction/

---

## PART 7 — COMMON ERRORS & FIXES

**"Unable to resolve module" errors**
```bash
# Clear the Metro bundler cache
npx expo start --clear
```

**"WatermelonDB JSI setup failed"**
This means the WatermelonDB native plugin isn't linked. 
You need a dev build (not Expo Go) for WatermelonDB JSI. 
Quick fix for testing: use the async SQLite adapter instead of JSI
by changing `jsi: true` to `jsi: false` in `src/db/index.ts`.
The app works the same, just slightly slower on startup.

**"Cannot find module 'react-native-purchases'"**
RevenueCat requires native code and won't work in Expo Go.
To test the paywall in development, create a dev build:
```bash
npx expo run:ios   # or run:android
```
Or just test the UI without real purchases by setting:
`EXPO_PUBLIC_DEV_UNLOCK_PREMIUM=true` in your `.env`.

**"expo-calendar not working"**
Calendar sync needs a dev build too (not Expo Go).
The app gracefully handles this — import buttons just won't work in Expo Go.

**TypeScript errors about decorators**
Make sure `babel.config.js` has `@babel/plugin-proposal-decorators` 
listed BEFORE `react-native-reanimated/plugin`.

**App crashes on Android immediately**
Add this to the top of your `_layout.tsx`:
```tsx
import 'react-native-url-polyfill/auto';
```

**"Network request failed" for Supabase**
Check that your `.env` values don't have trailing spaces and that 
`EXPO_PUBLIC_SUPABASE_URL` starts with `https://`.

---

## QUICK REFERENCE — Most Used Commands

```bash
npx expo start              # Start dev server (scan QR with Expo Go)
npx expo start --clear      # Start fresh (clears cache)
npx expo start --ios        # Open iOS Simulator
npx expo start --android    # Open Android Emulator
npx expo run:ios            # Build and run native iOS (needs Xcode)
npx expo run:android        # Build and run native Android (needs Android Studio)
eas build --platform ios    # Cloud build for iOS
npm run type-check          # Check TypeScript types
npm run lint                # Check code style
```

---

## HELP & RESOURCES

- **Expo docs:** https://docs.expo.dev (excellent, beginner-friendly)
- **React Native docs:** https://reactnative.dev/docs/getting-started  
- **WatermelonDB docs:** https://watermelondb.dev
- **Supabase docs:** https://supabase.com/docs
- **RevenueCat docs:** https://www.revenuecat.com/docs
- **Expo Discord:** https://chat.expo.dev (very active, friendly community)

Good luck building LifeQuest! 🏆
