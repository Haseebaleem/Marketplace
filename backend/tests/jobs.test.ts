import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Transporter } from "nodemailer";
import { prisma, resetDb } from "./helpers.js";
import { processEmailQueue } from "../src/jobs/emailQueue.js";
import { setTransporter } from "../src/services/mailer.js";

beforeEach(async () => {
  await resetDb();
  setTransporter(null);
});

afterAll(async () => {
  setTransporter(null);
  await prisma.$disconnect();
});

describe("email queue processor", () => {
  it("sends pending emails and marks them SENT", async () => {
    await prisma.emailQueue.createMany({
      data: [1, 2, 3].map((i) => ({ to: `u${i}@x.com`, subject: "Hi", body: "Body" })),
    });
    const result = await processEmailQueue();
    expect(result).toEqual({ sent: 3, failed: 0 });
    const rows = await prisma.emailQueue.findMany();
    expect(rows.every((r) => r.status === "SENT" && r.sentAt && r.attempts === 1)).toBe(true);
    // Nothing left to do.
    expect(await processEmailQueue()).toEqual({ sent: 0, failed: 0 });
  });

  it("retries failures and gives up after EMAIL_MAX_ATTEMPTS", async () => {
    setTransporter({
      sendMail: async () => {
        throw new Error("SMTP down");
      },
    } as unknown as Transporter);
    const email = await prisma.emailQueue.create({ data: { to: "x@x.com", subject: "S", body: "B" } });

    // Default max attempts is 5; each run makes one attempt.
    for (let i = 0; i < 4; i += 1) {
      await processEmailQueue(1);
      const row = await prisma.emailQueue.findUniqueOrThrow({ where: { id: email.id } });
      expect(row).toMatchObject({ status: "PENDING", attempts: i + 1, lastError: "SMTP down" });
    }
    await processEmailQueue(1);
    const final = await prisma.emailQueue.findUniqueOrThrow({ where: { id: email.id } });
    expect(final).toMatchObject({ status: "FAILED", attempts: 5 });

    // Exhausted emails are not picked up again.
    expect(await processEmailQueue()).toEqual({ sent: 0, failed: 0 });
  });

  it("never double-sends when two processors run at once", async () => {
    let sends = 0;
    setTransporter({
      sendMail: async () => {
        sends += 1;
        await new Promise((r) => setTimeout(r, 20));
        return { messageId: "x" };
      },
    } as unknown as Transporter);
    await prisma.emailQueue.createMany({
      data: Array.from({ length: 6 }, (_, i) => ({ to: `c${i}@x.com`, subject: "S", body: "B" })),
    });
    const [a, b] = await Promise.all([processEmailQueue(), processEmailQueue()]);
    expect(a.sent + b.sent).toBe(6);
    expect(sends).toBe(6);
  });
});
