import { prisma } from "@workspace/db";
import { sendFollowUpEmail } from "../utils/notifications/email";
import { appendFollowUpMessage } from "../utils/messages/appendFollowUpMessage";

const FOLLOW_UP_DELAY_MS = 24 * 60 * 60 * 1000; // 24 hours
const BATCH_SIZE = 20;

const getCustomerDisplayName = (customer: { name: string | null; email: string | null }) =>
  customer.name?.trim() || customer.email?.trim() || "there";

export const scheduleFollowUp = async (conversationId: string) => {
  const existing = await prisma.followUp.findFirst({
    where: { conversationId, status: "pending" },
  });
  if (existing) return;

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { workspaceId: true },
  });
  if (!conversation) return;

  await prisma.followUp.create({
    data: {
      conversationId,
      workspaceId: conversation.workspaceId,
      scheduledFor: new Date(Date.now() + FOLLOW_UP_DELAY_MS),
    },
  });
};

export const cancelPendingFollowUp = async (conversationId: string) => {
  await prisma.followUp.updateMany({
    where: { conversationId, status: "pending" },
    data: { status: "cancelled" },
  });
};

export const processDueFollowUps = async () => {
  const due = await prisma.followUp.findMany({
    where: { status: "pending", scheduledFor: { lte: new Date() } },
    take: BATCH_SIZE,
    include: {
      conversation: {
        include: {
          customer: true,
          workspace: { include: { user: true } },
        },
      },
    },
  });

  let sent = 0;
  let failed = 0;

  for (const followUp of due) {
    try {
      const { conversation } = followUp;
      const customer = conversation.customer;
      const customerName = getCustomerDisplayName(customer);

      const baseUrl = process.env.DASHBOARD_APP_URL?.replace(/\/$/, "");
      const conversationUrl = baseUrl
        ? `${baseUrl}/inbox/${conversation.id}`
        : "";

      const followUpText =
        `Hi ${customerName}! 👋 We're checking in on your recent support chat. ` +
        `Was your issue fully resolved? Feel free to reply here if you need anything else — we're happy to help.`;

      // Drop message into the chat thread (bypasses graph, keeps conversation resolved).
      await appendFollowUpMessage({
        threadId: conversation.threadId,
        workspaceId: conversation.workspaceId,
        conversationId: conversation.id,
        content: followUpText,
      });

      // Send email only if the customer has an email address.
      if (customer.email) {
        await sendFollowUpEmail({
          to: customer.email,
          customerDisplayName: customerName,
          conversationUrl,
        });
      }

      await prisma.followUp.update({
        where: { id: followUp.id },
        data: { status: "sent", sentAt: new Date() },
      });

      sent++;
    } catch (err) {
      console.error(`[followup] failed to process follow-up ${followUp.id}:`, err);
      failed++;
    }
  }

  return { processed: due.length, sent, failed };
};
