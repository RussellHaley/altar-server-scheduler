// Only known volunteering and private notice routes can override the default post-sign-in destination.
export function signInDestination(value: unknown): string {
  return typeof value === "string" && value === value.trim() && /^\/(?:volunteer|account\/notices)\/[A-Za-z0-9_-]{1,128}$/.test(value) ? value : "/account";
}

export function volunteerSignInHref(serviceId: string): string {
  return `/signin?returnTo=${encodeURIComponent(`/volunteer/${serviceId}`)}`;
}
