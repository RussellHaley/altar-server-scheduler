import { NoticeBadge } from "./notice-badge";
import { noticeMessage } from "@/lib/schedule-notices";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { massDate, massTime } from "@/lib/parish-time";
import { prisma } from "@/lib/prisma";

async function markRead(form: FormData) {
  "use server";
  const accountId = (await auth())?.user?.id;
  if (!accountId) return;
  await prisma.householdNotice.updateMany({ where: { id: String(form.get("id")), accountId, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/account");
}

async function markAllRead() {
  "use server";
  const accountId = (await auth())?.user?.id;
  if (!accountId) return;
  await prisma.householdNotice.updateMany({
    where: { accountId, readAt: null, withheldAt: null, event: { withdrawnAt: null } },
    data: { readAt: new Date() },
  });
  revalidatePath("/account");
}

export async function HouseholdNotices({ accountId }: { accountId: string }) {
  const notices = await prisma.householdNotice.findMany({
    where: { accountId, readAt: null, withheldAt: null, event: { withdrawnAt: null } }, include: { event: true }, orderBy: { event: { createdAt: "desc" } },
  });
  if (!notices.length) return <NoticeBadge count={0} />;
  return <section className="card"><div className="section-heading-actions"><div><NoticeBadge count={notices.length} /><h2>Schedule notices</h2></div><form action={markAllRead}><button type="submit" className="quiet-button">Mark all as read</button></form></div><ul className="plain-list">{notices.map(({ id, event }) =>
    <li key={id}><span><a href={`/account/notices/${id}`}>{noticeMessage[event.kind]}</a> {event.massName}{event.kind !== "published" && <> · {massDate(event.startsAt)} at {massTime(event.startsAt)}</>}{event.previousStart && <> (previously {massDate(event.previousStart)} at {massTime(event.previousStart)})</>}</span>
      <form action={markRead}><input type="hidden" name="id" value={id} /><button className="quiet-button">Mark Read</button></form></li>
  )}</ul></section>;
}
