# Scheduler product roadmap

**Infrastructure milestone complete.** The operator confirmed the [scheduler move to VPS01](../vps01-deployment-plan.md).

## App-wide list growth review

- [ ] Review every screen for lists that can grow without bound. Identify long tables, history and activity feeds, household records, notifications, invitations, and administration lists; add an appropriate search/filter, pagination or bounded-history approach and verify the screens remain usable on phones.

## Home Screen app and phone notifications

**Device testing underway.** Private Web Push test alerts are implemented. The first scheduled alert will notify adults when a published Mass their household was assigned to serve is cancelled. Scheduler must remain usable in a browser without installation or notification permission.

The [requirements](../scheduler-requirements.typ) (NOT-001–007) specify email first. The [technical design](../scheduler-technical-design.typ) calls for shared delivery logic across providers. Keep email available independently of optional Web Push. Installation and phone testing can proceed while email is being developed. Plan [urgent SMS](#urgent-sms-for-last-minute-changes) alongside Web Push. Households can receive texts without installing the app or enabling browser notifications.

### 1. Prove installation and sign-in on parish phones

The [passwordless access proposal](scheduler-passwordless-access.md) covers QR and email setup, device sign-out, recovery by email or SMS, and guardian-managed access for children.

- [x] Add a web app manifest, standalone launch and Home Screen icons using approved Guild artwork. The app uses the network for pages and keeps household data out of offline caches.
- [x] Link to installation guidance from sign-in and Help. Show iPhone and iPad instructions, Android browser menu instructions, or a browser install button when supported.
- [ ] Verify Home Screen installation, sign-in, sign-out, session expiry, relaunch and a site update on real iPhones and Android phones. Confirm ordinary browser access still works when installation is skipped. Test Web Push as part of device registration. See [Apple’s Home Screen guidance](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) and [Chrome’s notification settings](https://support.google.com/chrome/answer-3220216?co=GENIE.Platform%3DAndroid&hl=en).

### 2. Register a phone and send a private test alert

**Device test notes.** The operator tested notifications on iOS and in Brave on Windows. In Brave, turning on **Use Google services for push messaging** at `brave://settings/privacy` worked. Edge delivery is unverified. The operator did not find a similar setting in Edge, where the documented control is the site's **Notifications** permission. **Send Test Notification** targets the browser or installed app that initiated it. [Brave settings](https://support.brave.app/hc/en-us/articles/360017989132-How-do-I-change-my-Privacy-Settings) · [Edge site permissions](https://support.microsoft.com/en-us/edge/manage-website-notifications-in-microsoft-edge)

- [x] In Household & Settings, offer **Enable Notifications**, **Send Test Notification** and device removal. Ask permission only after a tap. Explain how to recover from denial. Allow several devices per adult account and a separate opt-in on each.
- [x] Use a service worker for Web Push. Bind each subscription to the signed-in adult. Disconnect it on sign-out or account change, support remote removal for lost phones and retire expired subscriptions. Keep subscription endpoints and VAPID private keys out of logs and source control.
- [ ] Test with consenting adults and isolated accounts on a separate HTTPS origin. Close the app, receive a test alert, tap it and open My Schedule after authentication. Verify denial, revocation, shared-phone account changes and removal. A disconnected device must receive no further sends.

### 3. Build the shared notification queue

**Next implementation step.** Use Scheduler's existing PostgreSQL database for durable events and delivery records. Capture the audience in the shared cancellation transaction used by the admin screen and reviewed scheduling batches. Start with an isolated run that records the intended recipients and destinations without sending messages.

- [ ] Run the delivery worker inside the existing Scheduler container on VPS01. Use the shared Scheduler log and persistent delivery status, with an operator control to pause sending. Follow the [technical design](../scheduler-technical-design.typ).
- [ ] Keep the queue and Web Push code reusable as a TypeScript library for Airsoft and future apps. Each app supplies its own recipient rules and runs the worker with its own database, device registrations, and pause control.
- [ ] Save one notification event and a snapshot of the affected recipients in the same database transaction as the schedule change, including reviewed scheduling batches. For a cancellation, capture everyone assigned before the change, including clergy. Route a minor’s alerts to the managing adult and group siblings and adult assignments under the same household account.
- [ ] Have one background worker dispatch committed events through email, Web Push and SMS adapters. Recheck account access, device registration, preferences and consent before each send. Require the existing explicit approval for SMS.
- [ ] Track each delivery by event, channel and destination so retries can resume without sending duplicates. Record delivery outcomes, bound retries and expire stale alerts. Keep rehearsal and restored databases disconnected from live delivery.

### 4. Pilot published Mass cancellations

- [ ] Use the shared queue to deliver one cancellation alert per affected household account per device or direct destination, according to the channel’s settings.
- [ ] In the cancellation warning, show who is affected and who needs direct contact. Preserve **Keep Mass** as the safe choice. Distinguish queued messages from confirmed personal contact. Keep a manual contact procedure for urgent changes.
- [ ] Use discreet lock-screen text such as “A Mass on your schedule was cancelled.” After sign-in, show the original date and time in an authorized cancellation notice. The cancelled Mass will already be absent from My Schedule.
- [ ] Verify that dismissing the warning, stale confirmations, failed transactions and unpublished changes send nothing. Test one published cancellation with an affected adult on two opted-in devices, two siblings serving together, and an unrelated household with an opted-in device. Verify both intended devices receive the alert and the unrelated device receives nothing. Also test a worker restart and an expired subscription.
- [ ] Pilot with Fr. Kenyon and willing households on both platforms. Check failures and delays, demonstrate how to pause sending and discard stale queued alerts, then review results before parish-wide opt-in.

### 5. Expand email and Web Push after the pilot

- [x] Badge the Home Screen icon for the private test alert on supported devices. Clear the badge when the alert is opened, dismissed, or the user signs out.
- [ ] Extend badging to the unread count for scheduled notices. Test that opening one notice leaves the badge accurate when others are still unread, and verify behavior on parish phones.

| Event | Proposed audience and timing |
| --- | --- |
| Rota published | One summary per affected adult account, suppressing duplicate assignment alerts |
| Published assignment added, changed or removed | Affected former and current households after the change |
| Mass rescheduled | Assigned households, with old and new date and time available after sign-in |
| Serving reminder | Optional, initially 24 hours before Mass. Recalculate after edits and suppress after cancellation, withdrawal or unpublishing |
| Withdrawal or volunteer request | Administrators for review, then the managing adult for a decision on their request |
| Request for cover | Eligible, available volunteers who opted in, only after an administrator opens the position |

Test parish-local time across daylight saving changes, rapid edits, unpublishing and republication. Update the publication and cancellation dialogs, Help and parish instructions when each event becomes available.

### Decisions for the parish before the pilot

1. Which events require email, and which may households turn off? Keep phone alerts voluntary.
2. Who checks failed sends and contacts households directly for urgent cancellations? Agree on the cutoff for personal follow-up.
3. Confirm the proposed private lock-screen wording and how long to retain notices and delivery records.

Before enabling reminders, settle timing, quiet hours and frequency using the [open notification questions](../scheduler-open-questions.typ).

## Urgent SMS for last-minute changes

**Proposed pilot.** Give Fr. Kenyon or another administrator a way to reach assigned households before they travel. Start with cancellations and time or location changes to a published Mass within the next **24 hours**. For a time change, use the earlier of the old and new start times. The parish should confirm that window before rollout. Keep routine reminders, rota announcements and general appeals out of SMS. Consider urgent cover requests later with separate volunteer consent.

### What the administrator sees

1. In the existing warning for a qualifying change, offer an unchecked **Send urgent text** option. Show the Mass, parish-local date and time, exact text, unique recipient count, estimated message segments and households needing a call. Limit recipients to affected assignments. Never expose one household’s number to another.
2. Preserve **Keep Mass** as the safe cancellation choice. When texting is selected, label the confirmation **Cancel Mass and Send Texts**. Recheck the schedule, audience and consent before committing. If they changed, refresh the preview and require confirmation again. A dismissed warning, failed save or draft edit sends nothing. A provider outage must still allow cancellation and show the call list.
3. For changes made through scheduling batches, require the same explicit SMS review before any texts go out. Provide a reviewed send action for a recently saved change using the original assignments. Show any prior sends to prevent duplicates.
4. Show queued, provider-accepted, delivered where reported, failed and unknown results. Delivery does not confirm that anyone read the text. Put households without SMS coverage and failed sends on the call list immediately. Assign a caller, flag unresolved contacts at the agreed deadline and let the caller record personal confirmation. Keep direct calls available even when delivery is reported.

Example for the preview, using fictional details

> SJHN parish: Mass on Sun 20 Dec at 10 am is cancelled. Please do not travel. Reply STOP to opt out.

### Enrollment and safeguards

- [ ] In My Household, let an adult choose and verify a mobile number and explicitly opt in to urgent texts. Existing primary and secondary phone numbers alone grant no permission. Record consent wording, time and withdrawal. Require fresh verification and consent after a number change.
- [ ] Send a minor’s alerts only to the managing adult. Resolve affected households from the assignments before the change. Send once per verified number per event, even for multiple family members. Omit names, absence reasons and private assignment details from texts.
- [ ] Support immediate opt-out in settings and by STOP. Suppress pending sends to that number and recheck eligibility before delivery. Tell recipients whether anyone monitors other replies and how to reach the parish urgently.
- [ ] Share the notification event and worker with email and Web Push. Queue SMS only on explicit approval. Set an expiry before the earlier relevant Mass start, discard superseded messages and avoid retrying an uncertain provider submission until reconciled. Keep SMS failures independent of schedule saves and other channels.

### Decisions and pilot checks

- [ ] Agree with Fr. Kenyon on qualifying emergencies, the time window, overnight sends, who monitors failures and when to start calling. For very short notice, start calls alongside texts.
- [ ] Compare providers for Canadian SMS delivery, two-way numbers, sender registration, STOP handling, delivery reports, message expiry, data retention and support. Price the number, verification, message segments, carrier fees and replies for a typical Mass and a busy month. Set a spending limit and a switch to pause SMS independently.
- [ ] Review consent, safeguarding and retention with the parish. Restrict delivery records to authorized staff, mask numbers in logs, keep credentials private and verify provider callbacks.
- [ ] Exercise the workflow against an isolated database and simulated provider. Cover duplicate submissions, shared numbers, reassignment, opt-out while queued, stale changes, delayed callbacks, outages and expiry. Ensure rehearsals and restores cannot send real texts.
- [ ] Pilot with consenting adults on different carriers, including a phone without the PWA. Use a clearly marked test message. Verify receipt, STOP, the call list and the spending limit before enabling live emergency texts.
