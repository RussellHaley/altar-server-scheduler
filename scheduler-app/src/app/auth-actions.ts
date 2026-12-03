"use server";

import { signInDestination } from "@/lib/sign-in-destination";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { googleSignInConfigured, trialSignInEnabled } from "@/lib/sign-in-configuration";

export async function googleSignIn(formData: FormData) {
  const destination = signInDestination(formData.get("returnTo"));
  if (!googleSignInConfigured()) redirect(`/signin?error=Configuration&returnTo=${encodeURIComponent(destination)}`);
  await signIn("google", { redirectTo: destination }, { prompt: "select_account" });
}

export async function googleEnrollmentSignIn(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!token) redirect("/signin");
  if (!googleSignInConfigured()) redirect("/signin?error=Configuration");
  await signIn("google", { redirectTo: `/enroll/${encodeURIComponent(token)}` }, { prompt: "select_account" });
}

export async function localSignIn(_: { message: string }, formData: FormData) {
  const token = String(formData.get("invitationToken") ?? "");
  const trial = trialSignInEnabled() && !token;
  try {
    await signIn(trial ? "trial-login" : "dev-login", {
      email: formData.get("email"),
      ...(trial ? { passcode: formData.get("passcode") } : { invitationToken: token }),
      redirectTo: token ? `/enroll/${encodeURIComponent(token)}` : signInDestination(formData.get("returnTo")),
    });
  } catch (error) {
    if (error instanceof AuthError) return { message: trial ? "The email address or trial passcode was incorrect." : "Sign-in wasn’t available for that email. Use an existing scheduler account or reopen your invitation." };
    throw error;
  }
  return { message: "" };
}

export async function switchInvitationAccount(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  await signOut({ redirectTo: token ? `/enroll/${encodeURIComponent(token)}` : "/signin" });
}

export async function logout() {
  await signOut({ redirectTo: "/signin" });
}
