import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { maxSavedChatTurns, type SchedulerChatReply } from "../scheduler-chat";

export type SchedulerChatContext = {
  tool: string;
  arguments: Record<string, unknown>;
  massIds: string[];
};

type SavedTurn = { requestId: string; question: string; reply: SchedulerChatReply };

export async function getSavedChat(accountId: string) {
  return prisma.schedulerChat.upsert({
    where: { accountId }, create: { accountId }, update: {},
  }).then((chat) => ({
    ...chat,
    turns: Array.isArray(chat.turns) ? chat.turns as unknown as SavedTurn[] : [],
    context: chat.context as SchedulerChatContext | null,
  }));
}

export async function appendChatTurn(chat: Awaited<ReturnType<typeof getSavedChat>>, turn: SavedTurn, context?: SchedulerChatContext) {
  const turns = [...chat.turns, turn].slice(-maxSavedChatTurns);
  const updated = await prisma.schedulerChat.updateMany({
    where: { accountId: chat.accountId, version: chat.version },
    data: {
      version: { increment: 1 },
      turns: turns as Prisma.InputJsonValue,
      ...(context ? { context: context as Prisma.InputJsonValue } : {}),
    },
  });
  return updated.count === 1;
}

export async function clearSavedChat(accountId: string, version: number) {
  const updated = await prisma.schedulerChat.updateMany({
    where: { accountId, version }, data: { turns: [], context: Prisma.DbNull, version: { increment: 1 } },
  });
  return updated.count === 1;
}

export async function saveChatScope(accountId: string, includeUnpublished: boolean) {
  await prisma.schedulerChat.upsert({
    where: { accountId }, create: { accountId, includeUnpublished }, update: { includeUnpublished },
  });
}
