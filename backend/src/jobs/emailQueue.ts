import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { sendMail } from "../services/mailer.js";

interface ClaimedEmail {
  id: string;
  to: string;
  subject: string;
  body: string;
  attempts: number;
}

/**
 * Drains up to `batchSize` PENDING emails. Each email is claimed with
 * SELECT … FOR UPDATE SKIP LOCKED inside its own transaction, so several API
 * instances can run the processor at once without double-sending.
 *
 * On failure the attempt counter goes up and the error is recorded; after
 * EMAIL_MAX_ATTEMPTS the email is marked FAILED and left for inspection.
 */
export const processEmailQueue = async (
  batchSize = 20,
): Promise<{ sent: number; failed: number }> => {
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < batchSize; i += 1) {
    // eslint-disable-next-line no-await-in-loop -- one claim per transaction by design
    const outcome = await prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<ClaimedEmail[]>`
          SELECT "id", "to", "subject", "body", "attempts"
          FROM "EmailQueue"
          WHERE "status" = 'PENDING' AND "attempts" < ${env.EMAIL_MAX_ATTEMPTS}
          ORDER BY "createdAt" ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        `;
        const email = rows[0];
        if (!email) return "empty" as const;

        try {
          await sendMail({ to: email.to, subject: email.subject, text: email.body });
          await tx.emailQueue.update({
            where: { id: email.id },
            data: {
              status: "SENT",
              sentAt: new Date(),
              attempts: { increment: 1 },
              lastError: null,
            },
          });
          return "sent" as const;
        } catch (err) {
          const attempts = email.attempts + 1;
          const exhausted = attempts >= env.EMAIL_MAX_ATTEMPTS;
          await tx.emailQueue.update({
            where: { id: email.id },
            data: {
              attempts,
              lastError: (err instanceof Error ? err.message : String(err)).slice(0, 1000),
              status: exhausted ? "FAILED" : "PENDING",
            },
          });
          logger.warn("Email send failed", {
            id: email.id,
            attempts,
            exhausted,
            err: err instanceof Error ? err.message : err,
          });
          return "failed" as const;
        }
      },
      { timeout: 60_000 },
    );

    if (outcome === "empty") break;
    if (outcome === "sent") sent += 1;
    else failed += 1;
  }

  return { sent, failed };
};
