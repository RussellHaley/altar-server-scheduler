import { massAppearanceSchema } from "@/lib/mass-appearance";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { configurationFromRows, readMonthlyConfiguration } from "@/lib/monthly-schedule";
import { parishDateKey } from "@/lib/parish-time";
import { serviceTimeValue } from "@/lib/zoned-time";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id || !session.user.isAdministrator) return new Response("Administrator access required", { status: 403 });
  const { id } = await params;
  const rota = await prisma.rota.findUnique({ where: { id }, include: { services: { include: { template: true }, orderBy: { startsAt: "asc" } } } });
  if (!rota) return new Response("Rota not found", { status: 404 });
  const configuration = readMonthlyConfiguration(rota.sourceMetadata);
  if (!configuration) return new Response("This rota has no monthly configuration", { status: 404 });
  try {
    const prefix = `monthly:${configuration.month}:`;
    const rows = rota.services.map((service) => {
      if (!service.template?.key) throw new Error("Each Mass needs a Mass form with a configuration key before export.");
      return { ...massAppearanceSchema.parse(service), key: service.sourceId?.startsWith(prefix) ? service.sourceId.slice(prefix.length) : `extra:manual-${service.id}`, date: parishDateKey(service.startsAt), time: serviceTimeValue(service.startsAt), name: service.name, templateKey: service.template.key };
    });
    const saved = configurationFromRows(configuration, rows);
    return new Response(JSON.stringify(saved, null, 2) + "\n", { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="mass-times-${configuration.month}.json"`, "Cache-Control": "no-store" } });
  } catch (error) { return new Response(error instanceof Error ? error.message : "The configuration could not be exported", { status: 422 }); }
}
