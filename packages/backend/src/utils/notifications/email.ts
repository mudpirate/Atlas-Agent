import { Resend } from "resend";

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

type FollowUpEmailPayload = {
  to: string;
  customerDisplayName: string;
  conversationUrl: string;
};

export const sendFollowUpEmail = async ({
  to,
  customerDisplayName,
  conversationUrl,
}: FollowUpEmailPayload) => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.warn("Skipping follow-up email because RESEND_API_KEY is not configured.");
    return;
  }

  const resend = new Resend(apiKey);

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;">
      <h2 style="margin-bottom: 12px;">Just checking in 👋</h2>
      <p>Hi ${escapeHtml(customerDisplayName)},</p>
      <p style="margin: 0 0 16px;">
        We wanted to follow up on your recent support conversation.
        Was your issue fully resolved, or is there anything else we can help you with?
      </p>
      <a
        href="${escapeHtml(conversationUrl)}"
        style="display: inline-block; padding: 10px 16px; background: #065f46; color: #ffffff; text-decoration: none; border-radius: 8px;"
      >
        Reply in chat
      </a>
      <p style="margin-top: 24px; color: #6b7280; font-size: 13px;">
        If everything is sorted, no action needed — we're always here if you need us.
      </p>
    </div>
  `;

  const { data, error } = await resend.emails.send({
    from: "Cenra Support <onboarding@resend.dev>",
    to: [to],
    subject: "How did we do? Following up on your support chat",
    html,
  });

  if (error) {
    console.error("Resend follow-up error:", error);
    throw new Error(error.message ?? "Failed to send follow-up email");
  }

  return data;
};

type EscalationEmailPayload = {
  to: string;
  customerDisplayName: string;
  customerEmail: string;
  messagePreview: string;
  conversationUrl: string;
};

export const sendEscalationEmail = async ({
  to,
  customerDisplayName,
  customerEmail,
  messagePreview,
  conversationUrl,
}: EscalationEmailPayload) => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.warn(
      "Skipping escalation email because RESEND_API_KEY or RESEND_FROM_EMAIL is not configured.",
    );
    return;
  }

  const resend = new Resend(apiKey);

  const html = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;">
      <h2 style="margin-bottom: 12px;">New escalated conversation</h2>
      <p style="margin: 0 0 8px;"><strong>Customer:</strong> ${escapeHtml(customerDisplayName)}</p>
      <p style="margin: 0 0 8px;"><strong>Email:</strong> ${escapeHtml(customerEmail)}</p>
      <p style="margin: 0 0 8px;"><strong>Message preview:</strong></p>
      <p style="margin: 0 0 16px; padding: 12px; background: #f3f4f6; border-radius: 8px;">${escapeHtml(messagePreview)}</p>
      <a
        href="${escapeHtml(conversationUrl)}"
        style="display: inline-block; padding: 10px 16px; background: #065f46; color: #ffffff; text-decoration: none; border-radius: 8px;"
      >
        Open conversation
      </a>
    </div>
  `;

  const { data, error } = await resend.emails.send({
    from: "Cenra Support <onboarding@resend.dev>",
    to: [to],
    subject: "New escalated conversation",
    html,
  });

  if (error) {
    console.error("Resend error:", error);
    throw new Error(error.message ?? "Failed to send escalation email");
  }

  return data;
};
