import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { chatFeedbackProof } from "@/lib/scheduler-chat/feedback-proof";
import { getSavedChat } from "@/lib/scheduler-chat/history";
import { schedulerChatEnabled } from "@/lib/scheduler-chat/inference";
import { SchedulingAssistant } from "./scheduling-assistant";

export default async function SchedulingAssistantPage() {
  if (!schedulerChatEnabled()) notFound();
  const session = await auth();
  if (!session?.user?.id || !session.user.isAdministrator) notFound();
  const accountId = session.user.id;
  const chat = await getSavedChat(accountId);
  const feedback = chat.turns.length ? await prisma.schedulerChatFeedback.findMany({
    where: { accountId, requestId: { in: chat.turns.map((turn) => turn.requestId) } },
    select: { requestId: true, rating: true, comment: true },
  }) : [];
  const feedbackByRequest = new Map(feedback.map(({ requestId, ...saved }) => [requestId, saved]));
  const turns = chat.turns.map(({ requestId, question, reply }) => {
    const proof = chatFeedbackProof(requestId, accountId);
    return { id: requestId, question, reply, feedback: proof ? { requestId, proof } : undefined, savedFeedback: feedbackByRequest.get(requestId) };
  });
  return <main className="shell">
    <header className="page-heading-actions"><h1>Scheduling Assistant</h1></header>
    <SchedulingAssistant key={accountId} initialTurns={turns} initialScope={chat.includeUnpublished} initialVersion={chat.version} />
  </main>;
}
