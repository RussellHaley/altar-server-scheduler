import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { noticeMessage } from "@/lib/schedule-notices";
import { massDate, massTime } from "@/lib/parish-time";
import { NoticeBadge } from "@/components/notice-badge";

export default async function ScheduleNoticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) notFound();
  const session = await auth();
  if (session?.user?.childProfileId) notFound();
  if (!session?.user?.id) redirect("/signin?returnTo=" + encodeURIComponent("/account/notices/" + id));
  const accountId = session.user.id;
  const notice = await prisma.$transaction(async tx => {
    const where = { id, accountId, withheldAt: null, event: { withdrawnAt: null } };
    const row = await tx.householdNotice.findFirst({ where, include: { event: true } });
    if (row && !row.readAt) await tx.householdNotice.updateMany({ where, data: { readAt: new Date() } });
    return row;
  });
  if (!notice) notFound();
  const { event } = notice;
  return <main className="shell"><article className="card"><h1>Schedule notice</h1><p>{noticeMessage[event.kind]}</p><strong>{event.massName}</strong>
    {event.kind !== "published" && <p>{massDate(event.startsAt)} at {massTime(event.startsAt)}</p>}
    {event.location && <p>Location: {event.location}</p>}{event.previousLocation && event.previousLocation !== event.location && <p>Previous location: {event.previousLocation}</p>}
    {event.previousStart && <p>Previously {massDate(event.previousStart)} at {massTime(event.previousStart)}</p>}
    <a href="/account">My Schedule</a><NoticeBadge count={0} /></article></main>;
}
