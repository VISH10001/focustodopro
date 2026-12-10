import { Capacitor, registerPlugin } from '@capacitor/core';

const NotificationScheduler = registerPlugin('NotificationScheduler');
export const usesNativeReminders = () => Capacitor.isNativePlatform();

export async function checkNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await NotificationScheduler.checkPermissions();
      return res?.granted || res?.display === 'granted';
    } catch (e) {
      console.warn('Native checkPermissions error:', e);
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return Notification.permission === 'granted';
  }
  return false;
}

export async function requestNotificationPermission() {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await NotificationScheduler.requestPermissions();
      return res?.granted || res?.display === 'granted';
    } catch (e) {
      console.warn('Native requestPermissions error:', e);
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    } catch {
      return false;
    }
  }
  return false;
}

export async function testNativeNotification() {
  if (Capacitor.isNativePlatform()) {
    try {
      return await NotificationScheduler.testNotification();
    } catch (e) {
      console.warn('testNotification error:', e);
    }
  } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    new Notification('Focus Pro Personal Edition Active', {
      body: 'Scheduled notifications and reminders are configured and working.',
      icon: '/favicon.svg',
    });
  }
}

let pendingNativeSync = Promise.resolve();
export function syncNativeReminders(reminders = []) {
  if (!usesNativeReminders()) return Promise.resolve(false);
  const next = pendingNativeSync.catch(() => {}).then(async () => {
    const result = await NotificationScheduler.syncAllReminders({ reminders });
    return result?.success === true && Number(result.scheduledCount) === reminders.length;
  });
  pendingNativeSync = next;
  return next;
}
