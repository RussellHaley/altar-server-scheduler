import { createHash, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { trialSignInEnabled } from "./sign-in-configuration";

export async function validTrialCredentials(email: string, passcode: unknown) {
  const path = process.env.AUTH_TRIAL_ACCOUNTS_FILE;
  if (!trialSignInEnabled() || !path || !email || typeof passcode !== "string" || !/^[a-f0-9]{64}$/.test(passcode)) return false;

  try {
    const accounts: Record<string, unknown> = JSON.parse(await readFile(path, "utf8"));
    const digest = Object.hasOwn(accounts, email) ? accounts[email] : undefined;
    if (typeof digest !== "string" || !/^[a-f0-9]{64}$/.test(digest)) return false;
    return timingSafeEqual(createHash("sha256").update(passcode).digest(), Buffer.from(digest, "hex"));
  } catch {
    return false;
  }
}
