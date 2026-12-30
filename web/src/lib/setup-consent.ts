/** 建站前必须逐项确认的 4 件事：纯逻辑，便于 node --test 直接覆盖。 */

export const SETUP_CONSENT_KEYS = ["publicRepo", "freeQuota", "noSla", "gitHistory"] as const;

export type SetupConsentKey = (typeof SETUP_CONSENT_KEYS)[number];

export type SetupConsentState = Record<SetupConsentKey, boolean>;

export function initialSetupConsents(): SetupConsentState {
  return { publicRepo: false, freeQuota: false, noSla: false, gitHistory: false };
}

export function withSetupConsent(
  consents: Readonly<Partial<SetupConsentState>>,
  key: SetupConsentKey,
  checked: boolean,
): SetupConsentState {
  return { ...initialSetupConsents(), ...consents, [key]: checked };
}

export function missingSetupConsents(consents: Readonly<Partial<SetupConsentState>>): SetupConsentKey[] {
  return SETUP_CONSENT_KEYS.filter((key) => consents[key] !== true);
}

export function allSetupConsentsGiven(consents: Readonly<Partial<SetupConsentState>>): boolean {
  return missingSetupConsents(consents).length === 0;
}
