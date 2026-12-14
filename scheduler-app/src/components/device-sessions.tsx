import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { IssueAccess } from "./device-access-forms";
import { endAccess } from "@/app/access/actions";
import { massDate, massTime } from "@/lib/parish-time";

export async function DeviceSessions() {
  const user = (await auth())?.user;
  if (!user?.id) return null;
  const owner = await prisma.userAccount.findUniqueOrThrow({ where: { id: user.id }, include: { managedMinors: { where: { status: "ACTIVE" } },
    sessions: { where: { expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } } } });
  return <section className="card"><h2>Device access</h2>
    {owner.verifiedEmail !== owner.email && <IssueAccess intent="verify" label="Verify Recovery Email" />}
    <IssueAccess intent="pair" label="Add a Device" />
    <ul className="plain-list">{owner.sessions.map(d => <li key={d.id}><span>{d.id === user.deviceSessionId ? "This device" :
      d.childProfileId ? owner.managedMinors.find(p => p.id === d.childProfileId)?.firstName + "’s device" : "Household device"} · {massDate(d.createdAt)} at {massTime(d.createdAt)}</span>
      <form action={endAccess}><input type="hidden" name="device" value={d.id} /><button className="quiet-button">Sign Out Device</button></form></li>)}</ul>
    <form action={endAccess}><input type="hidden" name="scope" value="all" /><button>Sign Out on All Devices</button></form>
    {owner.managedMinors.map(p => <div key={p.id}><h3>{p.firstName}’s schedule access</h3><IssueAccess intent="child" profileId={p.id} label="Give Access by QR" />
      {owner.email === owner.verifiedEmail && <IssueAccess intent="child-email" profileId={p.id} label="Send Setup to Guardian Email" />}
      <form action={endAccess}><input type="hidden" name="profileId" value={p.id} /><button className="quiet-button">Remove Child Access</button></form></div>)}
  </section>;
}
