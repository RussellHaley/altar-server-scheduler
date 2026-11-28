export function developmentLoginEmails(environment: Record<string, string | undefined> = process.env) {
  if (environment.APP_ENV === "production" || environment.NODE_ENV === "production" || environment.AUTH_DEV_MODE !== "true") return [];

  return [...new Set([environment.AUTH_DEV_EMAIL, environment.AUTH_DEV_EMAILS]
    .flatMap((value) => (value ?? "").split(","))
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean))];
}
