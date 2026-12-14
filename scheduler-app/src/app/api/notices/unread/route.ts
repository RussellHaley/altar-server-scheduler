import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
export async function GET() {
  const user = (await auth())?.user;
  const count = user?.id ? await prisma.householdNotice.count({ where: { accountId: user.id, readAt: null, withheldAt: null, event: { withdrawnAt: null } } }) : 0;
  return Response.json({ count }, { headers: { "Cache-Control": "private, no-store" } });
}
