"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { VolunteerOptions } from "@/lib/volunteering";
import { VolunteerForm } from "./volunteer-dialog";
import { CalendarPersonalAssignment } from "./calendar-personal-assignment";
import { LoadingLink } from "./loading-link";

export function VolunteerPageForm({ serviceId, options, ownRole, withdrawalUndo }: { serviceId: string; options: VolunteerOptions; ownRole?: string; withdrawalUndo?: { id: string; role: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const calendarHref = options.calendarMonth ? `/?calendar=1&month=${options.calendarMonth}` : "/?calendar=1";
  const form = options.choices.length ? <div aria-busy={busy}><VolunteerForm key={`${version}:${JSON.stringify(options.choices)}`} serviceId={serviceId} options={options} onBusy={setBusy} onClose={() => router.push(calendarHref)} onRetry={() => { setVersion((value) => value + 1); router.refresh(); }} /></div> : null;
  const needsHousehold = options.message.includes("My Household") || options.message.includes("availability");
  return <><CalendarPersonalAssignment serviceId={serviceId} canWithdraw={Boolean(options.massDetails && options.massDetails.startsAt > new Date())} ownRole={ownRole} withdrawalUndo={withdrawalUndo} />{form ?? <>{!ownRole && <p role="status">{options.message}</p>}<div className="page-error-actions"><LoadingLink href={calendarHref} className="quiet-button">View Parish Rota</LoadingLink>{needsHousehold && <LoadingLink href="/account/settings#availability-settings" className="serving-button">Open My Household</LoadingLink>}</div></>}</>;
}
