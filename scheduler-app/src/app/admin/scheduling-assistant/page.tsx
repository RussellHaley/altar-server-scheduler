import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { schedulerChatEnabled } from "@/lib/scheduler-chat/inference";
import { SchedulingAssistant } from "./scheduling-assistant";

export default async function SchedulingAssistantPage() {
  if (!schedulerChatEnabled()) notFound();
  const session = await auth();
  if (!session?.user?.id || !session.user.isAdministrator) notFound();
  return <main className="shell">
    <header className="page-heading-actions"><h1>Scheduling Assistant</h1></header>
    <SchedulingAssistant />
  </main>;
}
