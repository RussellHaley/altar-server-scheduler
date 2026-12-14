# Volunteer chat for SJHN and Airsoft

**Recommendation:** Pilot Matrix with a self-hosted Synapse homeserver on VPS01. Start with one community, one invite-only, end-to-end encrypted text room, and an Element Web link. Measure usage and operating cost before adding the second community or building chat into the apps.

## How chat fits into the scheduler

Keep the scheduler responsible for schedule changes and official alerts. The private Web Push test is implemented, and the [scheduler roadmap](scheduler-roadmap.md#3-build-the-shared-notification-queue) tracks the shared queue and cancellation pilot. Use chat for conversations such as arranging cover and asking coordination questions. A chat agreement becomes a schedule change once someone records it in the scheduler. Volunteer chat is a separate feature from the [administrator scheduling assistant](admin-scheduler-chat-requirements.md).

Google OAuth and app sign-in changes are outside this proposal. For the pilot, use separately provisioned Matrix accounts and room invitations. A future private in-app client needs a verified identity and a membership check. Access to a scheduler or Airsoft page alone should grant no Matrix room access.

### Optional chat bot notifications

If volunteers use the pilot room, try an opt-in bot for one coordination event. When an administrator explicitly opens a position for cover, Scheduler can queue a short post such as “Cover needed” in an approved volunteer room, with a link back to Scheduler. Room membership and each volunteer’s chat notification settings determine who sees the post or receives a phone alert.

Use the shared queue’s event ID to suppress duplicate posts. Keep the post free of household details and leave eligibility checks, responses and assignment changes in Scheduler. Cancellations and emergency messages to assigned households use Scheduler’s direct channels. In an encrypted Matrix room, run the bot as an encrypted client and keep its device keys in private storage.

## VPS01 layout and operating costs

VPS01 already uses Caddy for HTTPS and PostgreSQL for the apps. Reuse them for the pilot with a dedicated Synapse hostname, database and database role. Keep Synapse's media and signing keys in private storage, disable public registration and federation, and back up and restore the chat service independently of the app databases. Keep the server configuration and deployment definitions with the shared VPS01 infrastructure. [Synapse reverse proxy guide](https://element-hq.github.io/synapse/latest/reverse_proxy.html) · [Synapse configuration](https://element-hq.github.io/synapse/latest/usage/configuration/config_documentation.html)

| Layout | When it fits | Trade-off |
| --- | --- | --- |
| One Synapse instance with separate invite-only rooms | Both communities accept a shared service operator and account directory. | Less overhead. Room memberships separate conversations, while server administration and backups are shared. |
| Two Synapse instances on VPS01 | SJHN and Airsoft want distinct account directories, administration and restore boundaries. This is the preferred layout if both communities adopt chat and want that separation. | Give each instance its own hostname, database role, database, media storage and signing keys. Both still share host administrators and outages. |

Self-hosting gives the operator control over deployment, access and data retention. End-to-end encryption protects message contents from the homeserver. The server can still observe metadata such as room membership and event timing. Users need device verification and recovery keys to recover encrypted history. Backing up the server saves encrypted data and does not substitute for users' recovery keys. [Matrix client-server specification](https://spec.matrix.org/latest/client-server-api/) · [Element recovery guide](https://docs.element.io/latest/element-support/device-verification/how-to-ensure-you-have-a-recovery-key/)

The pilot adds one service to patch and monitor, plus database, media, and backup storage. A second instance adds further operating overhead. VPS01 capacity and actual cost have not been measured. Start with text, monitor RAM, CPU and disk growth, and check restore effort before committing to two instances or resizing the VPS.

## Client integration

1. Add a **Chat** entry to the pilot app that opens Element Web. Check joining, sending and replying on a phone, along with adding a second device, recovery, and removal of someone whose volunteer access ends. Keep pilot conversation content out of the scheduler's notification payloads.
2. If the pilot is useful, build a full-screen chat page with access from the app's normal navigation, a room list when needed, and a composer within easy reach on a phone. Both apps use React and Next.js, so they can reuse browser-side client code. Use the Matrix JavaScript SDK and its Rust encryption support. Budget for session isolation, browser key storage, multi-tab handling, device verification, recovery, and membership management. Element can remain available as a full client. [Matrix JavaScript SDK](https://github.com/matrix-org/matrix-js-sdk)

## Alternatives considered

| Option | Fit and trade-offs |
| --- | --- |
| **Continuwuity** | A lighter Matrix homeserver candidate if Synapse exceeds the VPS budget. It uses RocksDB and would have a separate storage and backup workflow. Validate client compatibility and restores before choosing it. [Continuwuity docs](https://www.continuwuity.org/introduction) |
| **Zulip** | One self-hosted service can run separate organizations on separate hostnames. Good for threaded discussions and search. The server can read messages, and documented end-to-end encryption applies to push notifications. [Organizations](https://zulip.readthedocs.io/en/stable/production/multiple-organizations.html) · [Security](https://zulip.com/security/) |
| **Rocket.Chat** | Self-hosting, encrypted private rooms and a Chat Engine iframe or SDK. Confirm pricing and that encrypted rooms work through the chosen embed before committing. [Chat Engine](https://docs.rocket.chat/docs/chat-engine) · [Encryption settings](https://docs.rocket.chat/docs/configure-e2e-encryption) |
| **Discord** | Two invite-only servers with a link from each app are simple to run. Discord hosts them and its text chat lacks end-to-end encryption. The official site widget shows server information and a join link. WidgetBot offers read and reply in an embed, and the bot can read messages in channels it can access. For a private pilot, disable guest mode and verify that signed-out visitors and nonmembers cannot read or post. [Invite settings](https://support.discord.com/hc/en-us/articles/29729107418519-Server-Member-Applications) · [Discord widget](https://discord.com/blog/add-the-discord-widget-to-your-site) · [WidgetBot](https://discord.com/discovery/applications/543225764036870167) · [Encryption](https://discord.com/blog/every-voice-and-video-call-on-discord-is-now-end-to-end-encrypted) |
| **TalkJS** | Hosted ready-made React chat. Use separate projects and authenticated user tokens. Useful for quick integration when provider-hosted messaging is acceptable. [React components](https://talkjs.com/docs/UI_Components/React/) · [Authentication](https://talkjs.com/docs/Features/Security/Authentication/) |
| **Stream Chat** | Hosted React components with more UI control and a teams feature for logical tenant separation. Useful if an app-native experience is the priority and hosting can be delegated. [React SDK](https://getstream.io/chat/sdk/react/) · [Multi-tenancy](https://getstream.io/docs/platform/multi-tenancy/) |
| **Signal** | Separate encrypted groups with optional approval for people joining via a group link. Volunteers use Signal on mobile or desktop. There is no official browser client or embeddable chat interface. [Group links](https://support.signal.org/hc/en-us/articles/360051086971-Group-Link-or-QR-code) · [Clients](https://signal.org/download/) |

The pilot community, chat hostnames, eventual tenant layout and production capacity are open decisions. This handoff records a recommendation for future implementation.
