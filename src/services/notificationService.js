import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const SETTINGS_KEY = 'notification_settings_v1'

export const DEFAULT_SETTINGS = {
  enabled: false,
  hour: 9,
  minute: 0,
  frequencyDays: 1,
}

export function loadNotifSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY))
    return stored ? { ...DEFAULT_SETTINGS, ...stored } : { ...DEFAULT_SETTINGS }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export async function saveAndSchedule(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))

  if (!Capacitor.isNativePlatform()) return { success: true }

  try {
    const perm = await LocalNotifications.requestPermissions()
    if (perm.display !== 'granted') return { success: false, reason: 'permission_denied' }

    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications })
    }

    if (!settings.enabled) return { success: true }

    const notifications = []
    const now = new Date()
    const next = new Date()
    next.setHours(settings.hour, settings.minute, 0, 0)
    if (next <= now) next.setDate(next.getDate() + settings.frequencyDays)

    for (let i = 0; i < 60; i++) {
      notifications.push({
        id: 2000 + i,
        title: 'English Tutor',
        body: 'Time for your English practice! Keep your streak going!',
        schedule: { at: new Date(next) },
        channelId: 'english_reminder',
      })
      next.setDate(next.getDate() + settings.frequencyDays)
    }

    await LocalNotifications.schedule({ notifications })
    return { success: true }
  } catch (e) {
    console.error('Notification scheduling failed:', e)
    return { success: false, reason: 'error' }
  }
}
