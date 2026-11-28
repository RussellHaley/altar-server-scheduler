type PersonAccount = {
  displayName: string; email: string;
  adultProfile?: { firstName: string; lastName: string } | null;
  authUser?: { name: string | null } | null;
};
export function accountNameMissing(name: string | null | undefined, email: string) {
  const value = name?.trim().toLowerCase();
  return !value || value === email.trim().toLowerCase() || ["development administrator", "bootstrap administrator", "administrator"].includes(value);
}
export function accountName(account: PersonAccount) {
  if (!accountNameMissing(account.displayName, account.email)) return account.displayName.trim();
  if (account.adultProfile) return `${account.adultProfile.firstName} ${account.adultProfile.lastName}`.trim();
  if (!accountNameMissing(account.authUser?.name, account.email)) return account.authUser!.name!.trim();
  return account.email;
}
