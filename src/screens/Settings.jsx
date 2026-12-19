import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { loadNotifSettings, saveAndSchedule } from '../services/notificationService'
import { AVATARS, loadAvatarSettings, saveAvatarSettings } from '../services/avatarSettings'
import '../styles/Settings.css'

const FREQ_OPTIONS = [
  { value: 1, label: 'Every day' },
  { value: 2, label: 'Every 2 days' },
  { value: 3, label: 'Every 3 days' },
  { value: 7, label: 'Once a week' },
]

export default function Settings({ onBack }) {
  const [settings, setSettings] = useState(loadNotifSettings)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(null)
  const [avatar, setAvatar] = useState(loadAvatarSettings)

  // Teacher settings apply immediately (the Save button is for reminders).
  const updateAvatar = (patch) => setAvatar(a => {
    const next = { ...a, ...patch }
    saveAvatarSettings(next)
    return next
  })

  const isNative = Capacitor.isNativePlatform()

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    const result = await saveAndSchedule(settings)
    setSaving(false)
    if (result.success) {
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } else if (result.reason === 'permission_denied') {
      setError('Notification permission denied. Please enable in system settings.')
    } else {
      setError('Failed to schedule notifications. Try again.')
    }
  }

  const hourPad = String(settings.hour).padStart(2, '0')
  const minutePad = String(settings.minute).padStart(2, '0')

  return (
    <div className="settings-screen">
      <div className="settings-top-bar">
        <button className="settings-back-btn" onClick={onBack}>←</button>
        <span className="settings-title">Settings</span>
      </div>

      <div className="settings-content">
        <div className="settings-section">
          <span className="settings-section-label">Teacher</span>

          <div className="settings-row">
            <div className="settings-row-text">
              <span className="settings-row-title">Animated teacher</span>
              <span className="settings-row-sub">Live2D avatar that talks with lip sync</span>
            </div>
            <button
              className={`toggle-btn${avatar.enabled ? ' toggle-btn--on' : ''}`}
              onClick={() => updateAvatar({ enabled: !avatar.enabled })}
            >
              <div className="toggle-thumb" />
            </button>
          </div>

          {avatar.enabled && (
            <>
              <div className="settings-divider" />
              <div className="settings-freq">
                <span className="settings-row-title">Look</span>
                <div className="freq-options">
                  {Object.entries(AVATARS).map(([id, a]) => (
                    <button
                      key={id}
                      className={`freq-btn${avatar.model === id ? ' freq-btn--active' : ''}`}
                      onClick={() => updateAvatar({ model: id })}
                    >
                      {a.emoji} {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="settings-section">
          <span className="settings-section-label">Reminders</span>

          <div className="settings-row">
            <div className="settings-row-text">
              <span className="settings-row-title">Enable reminders</span>
              <span className="settings-row-sub">Notification to practice English</span>
            </div>
            <button
              className={`toggle-btn${settings.enabled ? ' toggle-btn--on' : ''}`}
              onClick={() => setSettings(s => ({ ...s, enabled: !s.enabled }))}
            >
              <div className="toggle-thumb" />
            </button>
          </div>

          {settings.enabled && (
            <>
              <div className="settings-divider" />

              <div className="settings-row">
                <span className="settings-row-title">Time</span>
                <input
                  type="time"
                  className="time-input"
                  value={`${hourPad}:${minutePad}`}
                  onChange={e => {
                    const [h, m] = e.target.value.split(':').map(Number)
                    setSettings(s => ({ ...s, hour: h || 0, minute: m || 0 }))
                  }}
                />
              </div>

              <div className="settings-divider" />

              <div className="settings-freq">
                <span className="settings-row-title">Frequency</span>
                <div className="freq-options">
                  {FREQ_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      className={`freq-btn${settings.frequencyDays === opt.value ? ' freq-btn--active' : ''}`}
                      onClick={() => setSettings(s => ({ ...s, frequencyDays: opt.value }))}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {!isNative && (
          <p className="settings-native-hint">
            Notifications work on the Android app only
          </p>
        )}

        {error && <p className="settings-error">{error}</p>}

        <button
          className={`settings-save-btn${saved ? ' settings-save-btn--saved' : ''}`}
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save'}
        </button>
      </div>
    </div>
  )
}
