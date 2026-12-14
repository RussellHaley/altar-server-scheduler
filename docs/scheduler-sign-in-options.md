# Sign-in options for the parish scheduler

The parish scheduler already has Google sign-in code, so Google is the quickest option to enable. Email sign-in would give servers and parents a way to use their existing inbox without creating a Google account. The trial currently uses a separate email-and-passcode flow. [Google sign-in setup](../scheduler-app/README.md#google-sign-in-configuration) · [Sign-in configuration](../scheduler-app/src/auth.ts)

Google sign-in uses **OpenID Connect**, which builds on **OAuth 2.0** to confirm who is signing in. A Google account can use an existing email address, including one outside Gmail. [Google sign-in documentation](https://developers.google.com/identity/openid-connect/openid-connect) · [Google account setup](https://support.google.com/accounts/answer/27441?hl=en)

| Sign-in method | What servers and parents would do | What the parish would manage |
| --- | --- | --- |
| **Google** | Sign in with an existing Google account. There is no separate scheduler password. | Configure Google sign-in. Google handles passwords and recovery. [Auth.js Google provider](https://authjs.dev/getting-started/providers/google) |
| **Microsoft** | Use a personal Microsoft account or a work or school account if their organization permits it. | Add and configure Microsoft sign-in. Microsoft handles account recovery. [Microsoft provider setup](https://authjs.dev/getting-started/providers/microsoft-entra-id) |
| **Apple** | Sign in with an Apple Account. | Set up Apple sign-in for the web, which requires an associated Apple app identifier. [Apple web setup](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web/) |
| **Email link or code** | Enter the email address the parish invited, then open a one-time link or enter a short-lived code. | Set up outbound email and handle delivery problems. Users need access to their inbox when asked to sign in again. [Email links](https://authjs.dev/getting-started/providers/nodemailer) · [Email codes](https://better-auth.com/docs/plugins/email-otp) |
| **Parish-managed email and password** | Set a password for the scheduler. This is the traditional self-managed option. | Use an established authentication library and maintain secure password storage, email verification, password recovery, and protection against repeated guesses. [Next.js authentication guide](https://nextjs.org/docs/app/guides/authentication) · [Auth.js credentials guide](https://authjs.dev/getting-started/authentication/credentials) |
| **Passkey** | Approve sign-in using the device's fingerprint, face recognition, or PIN. Passkeys resist phishing. | Add passkey enrollment and a recovery route for someone who loses access to their devices. [FIDO Alliance passkey guide](https://fidoalliance.org/passkeys/) |

The parish can keep scheduler access by invitation with any of these methods. The scheduler decides who can see household schedules or administer the rota. Parents and guardians can manage a child's serving profile from their own account. [Scheduler access and invitations](../scheduler-app/README.md#local-development) · [Server profiles and invitations](../scheduler-app/README.md#server-profiles-and-invitations)

## Question for the group

Would you prefer Google sign-in, a link or code sent to your email, or a password just for the scheduler? Would Microsoft, Apple, or a passkey make it easier for you?
