import { IssueAccess } from "@/components/device-access-forms";
import { emailEnabled } from "@/lib/parish-email";
import { signInDestination } from "@/lib/sign-in-destination";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { googleSignIn } from "@/app/auth-actions";
import { LocalSignInForm } from "@/components/local-sign-in-form";
import { LoadingLink } from "@/components/loading-link";
import { NavigationIcon } from "@/components/navigation-icon";
import { developmentLoginEmails } from "@/lib/development-login";
import { googleSignInConfigured, localInvitationLoginEnabled, trialSignInEnabled } from "@/lib/sign-in-configuration";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; returnTo?: string }> }) {
  const { error, returnTo } = await searchParams;
  const destination = signInDestination(returnTo);
  const session = await auth();
  if (session?.user?.id) redirect(destination);
  const google = googleSignInConfigured();
  const emails = developmentLoginEmails();
  const trial = trialSignInEnabled();
  const local = trial || localInvitationLoginEnabled() || emails.length > 0;
  return <main className="shell auth-page">
    <section className="card auth-panel" aria-labelledby="sign-in-title">
      <header className="auth-heading"><h1 id="sign-in-title">{destination.startsWith("/volunteer/") ? "Sign in to volunteer" : "Sign in"}</h1><p>{destination.startsWith("/volunteer/") ? "Continue to your selected Mass and choose a serving role." : "Access your serving schedule and availability."}</p></header>
      {error && <p className="auth-notice" role="alert">{error === "Configuration" ? "Google sign-in isn’t set up yet." : "Sign-in could not be completed. Please try again."}</p>}
      {google && <form action={googleSignIn} className="form"><input type="hidden" name="returnTo" value={destination} /><button type="submit">Sign In With Google</button></form>}
      {google && local && <div className="auth-method-divider"><span>or use your email</span></div>}
      {local && <LocalSignInForm returnTo={destination} emails={emails} submitLabel="Sign In" trial={trial} />}
      <a className="quiet-button" href="/access">Enter a Parish Sign-In Code</a>
      {emailEnabled() && <IssueAccess intent="recover" label="Email a Sign-In Code" />}
      <footer className="auth-footer"><LoadingLink href="/?calendar=1" className="quiet-button auth-public-link" pendingLabel="Opening Parish Rota…"><NavigationIcon name="calendar" />View Parish Rota</LoadingLink><p><a href="/help#install-scheduler">Install Scheduler App</a></p>{!trial && <p>For a new account, ask the parish scheduler for an invitation.</p>}</footer>
    </section>
  </main>;
}
