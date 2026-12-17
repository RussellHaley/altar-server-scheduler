# Passwordless sign-in and device access

**Parish pilot proposal.** Families use QR codes or email links to sign in. Scheduler keeps each browser or Home Screen app signed in with a session that can be revoked. Start with QR and email. Add SMS codes later if families need them.

This is a small **web of trust**. The parish creates the account and connects it to the right household. An adult can approve their own devices. A guardian can give a child access to their own serving schedule. [Editable Draw.io diagrams](assets/scheduler-passwordless-access.drawio)

## First sign-in

![First sign-in through a parish-issued QR code or email link](assets/scheduler-passwordless-first-device.png)

A parish administrator enters the person's name, email and optional phone number, then links the relevant profile. In person, the recipient scans a QR code. For remote setup, the parish sends a link or code to the person's email. The recipient confirms the account and Scheduler creates a separate session for that browser or app. Each invitation works once and expires. Contacts entered during QR setup need verification before they can be used to sign in again. [Email link confirmation](https://supabase.com/docs/guides/auth/auth-email-templates#email-prefetching)

## Add a device or get back in

![Reconnection through a signed-in device, verified email or verified mobile](assets/scheduler-passwordless-reconnect.png)

- **Another device is signed in.** Use **Add a Device** to show a QR code. Scan it on the new device and enter the code it displays on the signed-in device to approve pairing.
- **All devices are signed out, or a session expired.** Request a fresh link at the verified email address. If the email opens outside the installed app or on a different device, enter the code in the app or browser where the session should start. When SMS is available, a code can also go to a verified mobile number.
- **The link expired or never arrived.** Request a replacement. If you have no signed-in device or access to a verified contact, contact the parish.

## Sign out and recover a lost account

![Sign-out for the current device, one remote device or all devices, with administrator controls](assets/scheduler-passwordless-signout.png)

| Action | What happens |
| --- | --- |
| **Sign Out** | Ends the current session and clears its cookie. |
| **Sign Out Device** | Ends the selected session and cancels any pending pairing it started. |
| **Sign Out on All Devices** | Ends every session for the account, including the current one, and cancels pending links, codes and QR approvals. |
| **Sign Out User on All Devices** | An administrator ends every session for the selected user and cancels pending sign-ins. The user can still request a fresh link or code. |
| **Disable Account** | An administrator revokes access and blocks new sign-ins while preserving the account and rota history. After review, an administrator can re-enable the account and issue a fresh invitation. |

Disconnect Web Push for sessions that end. If a lost phone can still read Scheduler sign-in emails or texts, the parish disables the account first. The parish verifies the owner in person or through an established contact independent of the lost phone, then verifies a safe contact before restoring access. The parish also handles changes to recovery contacts during the pilot. [Recovery after suspected compromise](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html#account-recovery-after-suspected-compromise)

## Give a child access

![A guardian gives a child access to their schedule and can revoke it](assets/scheduler-passwordless-child-access.png)

A guardian chooses **Give Access** for an existing child profile, then approves a QR code or uses a link sent to the guardian's verified email. The child can see their own serving schedule and sign out. The guardian still manages availability and can sign out one child device or remove all access for that child. To reconnect, the guardian approves the device again. A change of guardian ends the child's old sessions and pending invitations. [Existing guardian and child profiles](../scheduler-app/README.md#server-profiles-and-invitations)

## Administrator password

Administrators sign in the same way as other adults. Ordinary admin views and routine scheduling use the signed-in admin account. Ask for the admin's personal password when they grant administrator access, sign out another user on all devices, disable or re-enable an account, or replace a recovery contact.

A second administrator approves setting or resetting the password. Each administrator sets their own password privately. Scheduler stores a salted password hash and limits attempts. One administrator can act immediately to disable a compromised account. Keep the parish operator's SSH recovery path available if an administrator is locked out. [Password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## Pilot checks

- Use short-lived, single-use sign-in credentials and keep their values out of logs. Store sessions on the server so revocation takes effect when a device next connects. Record admin approvals and account-control actions. [Session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- Someone who gets into an active session may still see the information that account can normally see. A stolen phone with inbox access can also request a fresh link. The pilot relies on revocation and parish-assisted recovery for those cases. Defer SMS, additional MFA, and a general recent-verification window.
- Test sign-in, revocation, lost-phone recovery, and guardian access on installed iPhone and Android apps and a desktop browser, using a rehearsal database and simulated delivery.

Scheduler already has [enrollment invitations](../scheduler-app/src/app/enroll/%5Btoken%5D/page.tsx), [trial passcodes](../scheduler-app/src/auth.ts), and [Web Push device records](../scheduler-app/src/lib/push-devices.ts). The passwordless sign-in and account controls above are proposed.
