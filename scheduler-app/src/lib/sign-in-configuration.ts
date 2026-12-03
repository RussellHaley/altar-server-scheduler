type Environment = Record<string, string | undefined>;

export function googleSignInConfigured(environment: Environment = process.env) {
  const id = environment.AUTH_GOOGLE_ID?.trim() ?? "";
  const secret = environment.AUTH_GOOGLE_SECRET?.trim() ?? "";
  const placeholder = /^(replace|placeholder|your[-_ ]|example|dummy|change[-_ ]?me)/i;
  return id.endsWith(".apps.googleusercontent.com") && !!secret && !placeholder.test(id) && !placeholder.test(secret);
}

export function localInvitationLoginEnabled(environment: Environment = process.env) {
  return environment.APP_ENV === "local" && environment.NODE_ENV !== "production" && environment.AUTH_DEV_MODE === "true";
}

export function trialSignInEnabled(environment: Environment = process.env) {
  return environment.APP_ENV === "trial" && Boolean(environment.AUTH_TRIAL_ACCOUNTS_FILE);
}
