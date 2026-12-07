CREATE TYPE "ChatFeedbackRating" AS ENUM ('UP', 'DOWN');

CREATE TABLE "SchedulerChatFeedback" (
    "requestId" UUID NOT NULL,
    "accountId" TEXT NOT NULL,
    "rating" "ChatFeedbackRating" NOT NULL,
    "comment" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchedulerChatFeedback_pkey" PRIMARY KEY ("requestId"),
    CONSTRAINT "SchedulerChatFeedback_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "UserAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
