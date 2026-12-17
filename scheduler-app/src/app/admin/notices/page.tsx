import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { deliveryScope } from "@/lib/delivery-scope";
import { prisma } from "@/lib/prisma";
import { priorEventReview } from "@/lib/urgent-texts";
import { massDate, massTime } from "@/lib/parish-time";
import { sendReviewed, recordCall, controlSending, releaseHeld } from "./actions";

export default async function NoticesPage() {
  if (!(await auth())?.user?.isAdministrator) notFound();
  const followUpMinutes = Number(process.env.SCHEDULER_CALL_LEAD_MINUTES);
  const settings = await prisma.noticeSettings.findUnique({ where: { id: "worker" } });
  const scope = deliveryScope();
  const configured = scope !== "offline";
  const paused = settings?.paused;
  const deliveryStatus = !configured ? "Off in server configuration"
    : `${scope === "simulate" ? "Simulation" : "Live"} · ${paused ? "Queue paused" : "Queue enabled"}`;
  const oldest = await prisma.noticeDelivery.findFirst({ where: { status: "queued" }, orderBy: { notice: { event: { createdAt: "asc" } } }, select: { notice: { select: { event: { select: { createdAt: true } } } } } });
  const events = await prisma.scheduleNotice.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: {
    recipients: { include: { account: { select: { displayName: true, phonePrimary: true } }, deliveries: true } },
  } });
  return <main className="shell"><h1>Schedule notices and calls</h1><p role="status">Delivery: {deliveryStatus}</p>
    {!configured && <p>Enable delivery in the server configuration before managing the queue from this page. In-app notices from schedule changes still appear in My Schedule.</p>}
    {configured && <p>Last worker check: {settings?.checkedAt ? massTime(settings.checkedAt) + " · " + massDate(settings.checkedAt) : "Awaiting check"}.
      {oldest && <> Oldest queued notice: {Math.max(0, Math.floor((Date.now() - +oldest.notice.event.createdAt) / 60000))} minutes.</>}</p>}
    <form action={controlSending}>{configured && <button name="op" value={paused ? "resume" : "pause"}>{paused ? "Resume Queue" : "Pause Queue"}</button>}
      <button name="op" value="discard" className="quiet-button">Discard Stale Queued Alerts</button></form>
    {!events.length && <p>No schedule notices recorded.</p>}{await Promise.all(events.map(async event => {
      const preview = !event.withdrawnAt && ["cancelled", "rescheduled", "relocated"].includes(event.kind) ? (await priorEventReview(prisma, event.id)).preview : null;
      const sent = event.recipients.some(r => r.deliveries.some(d => d.channel === "sms"));
      return <section className="card" key={event.id}><h2>{event.massName} · {event.kind}</h2><p>{massDate(event.startsAt)} at {massTime(event.startsAt)}</p>
        {preview?.qualifies && !sent && preview.count > 0 && <form action={sendReviewed} className="form"><p>{preview.body}</p>
          <p>{preview.count} recipients · {preview.segments} estimated segments</p>
          <input type="hidden" name="event" value={event.id} /><input type="hidden" name="revision" value={preview.revision} /><button>Approve and Send Urgent Texts</button></form>}
        {event.recipients.some(r => r.deliveries.some(d => d.status === "held")) && <form action={releaseHeld} className="form"><p>Audience exceeds the configured sending limit. Review the households before releasing these deliveries.</p>
          <input type="hidden" name="event" value={event.id} /><label>Reason for release<input required maxLength={300} name="reason" /></label><button>Release Held Deliveries</button></form>}
        {event.directContacts.length > 0 && <p>Needs direct contact: {event.directContacts.join(", ")}</p>}
        <ul className="plain-list">{event.recipients.map(r => <li key={r.id}><span>{r.account.displayName} · {r.account.phonePrimary ?? "No primary phone"}
          <small>{r.deliveries.map(d => d.channel + ": " + d.status).join(", ") || "Direct contact needed"}</small>
          {!r.confirmedAt && Number.isFinite(followUpMinutes) && followUpMinutes > 0 && Math.min(+event.startsAt, +(event.previousStart ?? event.startsAt)) - Date.now() <= followUpMinutes * 60000 && <strong>Call now · confirmation overdue</strong>}
          <small>{r.confirmedAt ? "Personally confirmed" : r.callerId ? "Caller assigned · awaiting confirmation" : "Awaiting personal confirmation"}</small></span>
          {!r.confirmedAt && <form action={recordCall}><input type="hidden" name="notice" value={r.id} /><button name="op" value="assign">Assign Me</button><button name="op" value="confirmed">Record Personal Confirmation</button></form>}</li>)}</ul>
      </section>;
    }))}</main>;
}
