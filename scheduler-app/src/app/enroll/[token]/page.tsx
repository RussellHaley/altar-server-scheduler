import { auth } from "@/auth";
import { AcceptInvitationForm } from "@/components/accept-invitation-form";
import { LocalSignInForm } from "@/components/local-sign-in-form";
import { googleEnrollmentSignIn, switchInvitationAccount } from "@/app/auth-actions";
import { hashEnrollmentToken, isInvitationUsable } from "@/lib/enrollment";
import { googleSignInConfigured, localInvitationLoginEnabled } from "@/lib/sign-in-configuration";
import { prisma } from "@/lib/prisma";

export default async function EnrollmentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invitation = await prisma.enrollmentInvitation.findUnique({ where: { tokenHash: hashEnrollmentToken(token) }, include: { targetProfile: true } });
  if (!invitation || invitation.displayName || !isInvitationUsable(invitation)) return <main className="shell auth-page"><section className="card auth-panel"><h1>Invitation Unavailable</h1><p>This invitation has expired, was cancelled or has already been used. Ask your scheduler for a new link.</p><a href="/signin">Go To Sign In →</a></section></main>;
  const session = await auth();
  const google = googleSignInConfigured();
  const local = localInvitationLoginEnabled();
  if (!session) return <main className="shell auth-page"><section className="card auth-panel"><h1>Accept Your Invitation</h1><p>This invitation is for <strong>{invitation.email}</strong>.</p>
    {google && <form action={googleEnrollmentSignIn} className="form"><input type="hidden" name="token" value={token} /><button type="submit">Sign In With Google</button></form>}
    {local && <div className="local-sign-in-section"><span className="auth-mode-label">Local Preview</span><p className="field-help">Continue with the invited email to test this invitation locally.</p><LocalSignInForm email={invitation.email} invitationToken={token} /></div>}
    {!google && !local && <p className="auth-notice">Sign-in isn’t set up yet. Please contact your scheduler; your invitation has not been used.</p>}
  </section></main>;
  const signedInEmail = session.user.email?.toLowerCase();
  if (signedInEmail !== invitation.email.toLowerCase()) return <main className="shell auth-page"><section className="card auth-panel"><h1>Switch Accounts To Continue</h1><p>This invitation is for <strong>{invitation.email}</strong>.</p><p>You’re signed in as <strong>{session.user.email}</strong>.</p><form action={switchInvitationAccount} className="form"><input type="hidden" name="token" value={token} /><button type="submit">Switch Account</button></form><p className="field-help">Your invitation will stay open.</p></section></main>;
  return <main className="shell auth-page"><section className="card auth-panel"><h1>Accept Your Invitation</h1><p>Join the parish scheduler as <strong>{invitation.email}</strong>.</p>{invitation.targetProfile && <p>Your server profile, <strong>{invitation.targetProfile.firstName} {invitation.targetProfile.lastName}</strong>, will be connected automatically.</p>}<AcceptInvitationForm token={token} /></section></main>;
}
