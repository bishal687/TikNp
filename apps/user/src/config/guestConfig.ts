// Configurable guest browsing thresholds
export interface GuestThresholds {
  noPopup: number // Videos before any popup consideration
  firstInvitation: number // Videos before first signup invitation
  secondInvitation: number // Videos before second (larger) signup invitation
}

export const DEFAULT_GUEST_THRESHOLDS: GuestThresholds = {
  noPopup: 5,
  firstInvitation: 10,
  secondInvitation: 20,
}

export interface GuestConfig {
  thresholds: GuestThresholds
  sessionResetHours: number // Hours before session resets
  invitationDismissalCooldownMinutes: number // Minutes before invitation can reappear
}

export const DEFAULT_GUEST_CONFIG: GuestConfig = {
  thresholds: DEFAULT_GUEST_THRESHOLDS,
  sessionResetHours: 24,
  invitationDismissalCooldownMinutes: 30,
}

// Storage key for guest session data
export const GUEST_SESSION_KEY = 'tiknp_guest_session'
export const GUEST_CONFIG_KEY = 'tiknp_guest_config'
