import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function requestPermissions() {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleNotification(title: string, body: string, date: Date, id: string) {
  // Cancel any existing notification for this specific quest/habit
  await Notifications.cancelScheduledNotificationAsync(id);

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: { id },
    },
    trigger: date,
  });
}

export async function cancelNotification(id: string) {
  await Notifications.cancelScheduledNotificationAsync(id);
}
