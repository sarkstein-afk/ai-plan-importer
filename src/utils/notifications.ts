import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type { PlanItem } from '../types/plan';

function isAndroidExpoGo() {
  return Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

export async function schedulePlanNotification(item: PlanItem) {
  // Expo Go SDK 53+ shows a red console error when expo-notifications is loaded on Android.
  // Keep reminders disabled in Expo Go; they work in a development build / APK.
  if (isAndroidExpoGo() || !item.start_at) return null;

  const Notifications = await import('expo-notifications');
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return null;

  const triggerDate = new Date(item.start_at);
  triggerDate.setMinutes(triggerDate.getMinutes() - (item.reminder_minutes_before ?? 10));
  if (triggerDate.getTime() <= Date.now()) return null;

  return Notifications.scheduleNotificationAsync({
    content: { title: item.title, body: '计划快开始了，去执行一下。' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerDate },
  });
}
