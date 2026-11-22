import { isoDateFormat } from "@/lib/calendar-date";
import { nextUnscheduledMonth } from "@/lib/rota-month-availability";
import { auth } from "@/auth";
import { MonthlyRotaBuilder } from "@/components/monthly-rota-builder";
import { prisma } from "@/lib/prisma";
import { newMonthConfiguration, monthlyConfigurationSchema, nextMonth, readMonthlyConfiguration } from "@/lib/monthly-schedule";
import { parishDateKey } from "@/lib/parish-time";
import starterConfiguration from "../../../../../prisma/monthly-template.json";

export default async function NewMonthPage() {
  const session = await auth();
  if (!session?.user?.isAdministrator) return <main className="shell"><h1>Administrator access required</h1></main>;
  const [latest, templates, existingRotas] = await Promise.all([
    prisma.rota.findFirst({ where: { sourceId: { startsWith: "monthly:" } }, orderBy: { startDate: "desc" } }),
    prisma.serviceTemplate.findMany({ where: { isActive: true, key: { not: null }, requirements: { some: {} } }, orderBy: { name: "asc" } }),
    prisma.rota.findMany({ select: { id: true, name: true, startDate: true, endDate: true }, orderBy: { startDate: "asc" } }),
  ]);
  const saved = readMonthlyConfiguration(latest?.sourceMetadata);
  const today = parishDateKey(new Date());
  const month = nextUnscheduledMonth(nextMonth(today.slice(0, isoDateFormat.monthLength)), existingRotas);
  const initial = newMonthConfiguration(saved ?? monthlyConfigurationSchema.parse(starterConfiguration), month);
  return <main className="shell monthly-page"><p><a href="/admin/rota">← Rota administration</a></p><h1>Add a new month</h1><p>{saved ? "Your usual Mass times are filled in from the last month." : "The parish’s usual Mass times are filled in."} Review any exceptions, then add the month to create an editable draft rota with these Masses.</p>
    {templates.length ? <MonthlyRotaBuilder initial={initial} templates={templates} today={today} existingRotas={existingRotas.map((rota) => ({ ...rota, startDate: rota.startDate.toISOString(), endDate: rota.endDate.toISOString() }))} /> : <section className="card"><h2>Load Mass forms first</h2><p><a href="/admin/rota">Return to Rota administration</a> and load Mass forms before adding a month.</p></section>}
  </main>;
}
