import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name:        'LifeQuest',
  slug:        'lifequest',
  scheme:      'lifequest',
  version:     '1.0.0',
  orientation: 'portrait',
  icon:        './assets/icon.png',
  userInterfaceStyle: 'dark',

  splash: {
    image:           './assets/splash.png',
    resizeMode:      'contain',
    backgroundColor: '#1E1F3A',
  },

  assetBundlePatterns: ['**/*'],

  ios: {
    supportsTablet:      true,
    bundleIdentifier:    'com.akazinhle.lifequest',
    buildNumber:         '1',
    infoPlist: {
      // Calendar access
      NSCalendarsUsageDescription:
        'LifeQuest syncs with your calendar to show events on the Day Plan.',
      NSCalendarsFullAccessUsageDescription:
        'LifeQuest needs full calendar access to sync your events.',
      // Photo library (diary attachments)
      NSPhotoLibraryUsageDescription:
        'LifeQuest needs photo access to attach images to your diary entries.',
      NSMicrophoneUsageDescription:
        'LifeQuest uses the microphone to record voice notes in your diary.',
      // Notifications
      NSUserNotificationUsageDescription:
        'LifeQuest sends reminders for your tasks and habits.',
    },
  },

  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#1E1F3A',
    },
    package:      'com.yourname.lifequest',
    versionCode:  1,
    permissions: [
      'READ_CALENDAR',
      'WRITE_CALENDAR',
      'READ_MEDIA_IMAGES',
      'CAMERA',
      'RECORD_AUDIO',
      'RECEIVE_BOOT_COMPLETED',
      'VIBRATE',
    ],
  },

  web: {
    favicon: './assets/favicon.png',
  },

  plugins: [
    'expo-router',
    'expo-font',
    [
      'expo-calendar',
      {
        calendarPermission:
          'Allow LifeQuest to access your calendar to sync events.',
      },
    ],
    [
      'expo-notifications',
      {
        icon:  './assets/notification-icon.png',
        color: '#1E1F3A',
      },
    ],
  ],

  extra: {
    ...config.extra,
    eas: {
      ...config.extra?.eas,
      projectId: '5a828ef0-4d8c-413e-a03c-e94fe497aec5',
    },
  },

  // Environment variables exposed to the JS bundle
  // Set these in a .env file (see .env.example)
  // EXPO_PUBLIC_* vars are safe to include in the bundle
});
