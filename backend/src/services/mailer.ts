import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

let transporter: Transporter | null = null;

/**
 * SMTP when MAIL_HOST is configured (Mailtrap in dev, a real provider in
 * prod). Without it — or under test — a JSON transport "delivers" the
 * message by serialising it, so the queue still drains and the app works
 * with zero mail setup.
 */
const createTransporter = (): Transporter => {
  if (env.MAIL_HOST && env.NODE_ENV !== "test") {
    return nodemailer.createTransport({
      host: env.MAIL_HOST,
      port: env.MAIL_PORT ?? 587,
      secure: env.MAIL_SECURE,
      auth:
        env.MAIL_USER && env.MAIL_PASS
          ? { user: env.MAIL_USER, pass: env.MAIL_PASS }
          : undefined,
    });
  }
  return nodemailer.createTransport({ jsonTransport: true });
};

export const getTransporter = (): Transporter => {
  if (!transporter) {
    transporter = createTransporter();
    if (!env.MAIL_HOST) {
      logger.info("MAIL_HOST not set — emails are logged, not sent");
    }
  }
  return transporter;
};

/** Test hook: swap in a fake transport (e.g. one that throws). */
export const setTransporter = (t: Transporter | null): void => {
  transporter = t;
};

export const sendMail = async (msg: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> => {
  const info = await getTransporter().sendMail({
    from: env.MAIL_FROM,
    to: msg.to,
    subject: msg.subject,
    text: msg.text,
  });
  if (!env.MAIL_HOST) {
    logger.debug("Email (logged only)", { to: msg.to, subject: msg.subject, id: info.messageId });
  }
};
