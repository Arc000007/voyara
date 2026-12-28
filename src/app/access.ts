export const accessZones = [1, 2, 3];
export const duties = {
  VERIFIER: "Check time-limited passport results",
  ISSUER: "Issue or revoke assigned zone passes",
  VENDOR: "Manage assigned inventory",
  OPERATOR: "Acknowledge assigned safety incidents",
  OFFICER: "Update assigned cases",
  AUDITOR: "Read redacted platform activity",
} as const;
export type Duty = keyof typeof duties;
export const zones = [
  "Asia/Kolkata",
  "UTC",
  "Asia/Tokyo",
  "Europe/London",
  "America/New_York",
  "Australia/Sydney",
];
