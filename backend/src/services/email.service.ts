import { waitUntil } from "@vercel/functions";
import type { Locale, OrderStatus } from "@marketplace/shared";
import { formatPrice } from "@marketplace/shared";
import { prisma } from "../config/prisma.js";
import { logger } from "../config/logger.js";
import { env } from "../config/env.js";

export interface EmailEnqueueInput {
  to: string;
  subject: string;
  body: string;
}

/**
 * Enqueue an email for later delivery. The background processor in
 * jobs/emailQueue.ts picks up PENDING rows and dispatches them through the
 * configured SMTP transport, retrying on failure.
 */
export const enqueueEmail = async (input: EmailEnqueueInput): Promise<void> => {
  try {
    await prisma.emailQueue.create({ data: input });
    // Serverless has no timer to run the queue: send right after the
    // response instead (the scheduled job still retries failures).
    if (process.env.VERCEL) {
      waitUntil(
        import("../jobs/emailQueue.js")
          .then((m) => m.processEmailQueue())
          .catch((err: unknown) => logger.error("Email send after request failed", { err: err instanceof Error ? err.message : err })),
      );
    }
  } catch (err) {
    // Enqueueing must not break the originating request — log and continue.
    logger.error("Failed to enqueue email", {
      err: err instanceof Error ? err.message : err,
      to: input.to,
      subject: input.subject,
    });
  }
};

const frontendUrl = () => env.FRONTEND_URL.split(",")[0]?.trim() ?? "";

type Email = Omit<EmailEnqueueInput, "to">;
type L = Locale | null | undefined;

/** Emails go out in the language the person uses the site in (Arabic by default). */
const pick = (locale: L, en: Email, ar: Email): Email => (locale === "en" ? en : ar);
const money = (sar: string, locale: L) => formatPrice(sar, "SAR", locale === "en" ? "en" : "ar");

const SIG_EN = "\n\n— The Marketplace team";
const SIG_AR = "\n\n— فريق ماركت بليس";

const ROLE_AR: Record<string, string> = { BUYER: "مشترٍ", SUPPLIER: "بائع", ADMIN: "مسؤول" };

export const welcomeEmail = (name: string, role: string, locale?: L): Email =>
  pick(
    locale,
    {
      subject: "Welcome to Marketplace",
      body: `Hi ${name},

Welcome to Marketplace! Your account has been created as a ${role.toLowerCase()}.${role === "SUPPLIER" ? "\n\nBefore you list products, verify your identity with Nafath from your seller dashboard." : ""}

You can sign in any time at ${frontendUrl()}/login. If you didn't sign up, please ignore this message.${SIG_EN}`,
    },
    {
      subject: "مرحباً بك في ماركت بليس",
      body: `مرحباً ${name}،

أهلاً بك في ماركت بليس! تم إنشاء حسابك بصفة ${ROLE_AR[role] ?? role}.${role === "SUPPLIER" ? "\n\nقبل عرض منتجاتك، يرجى توثيق هويتك عبر نفاذ من لوحة البائع." : ""}

يمكنك تسجيل الدخول في أي وقت عبر ${frontendUrl()}/login. إذا لم تقم بالتسجيل، يرجى تجاهل هذه الرسالة.${SIG_AR}`,
    },
  );

interface OrderEmailContext {
  buyerName: string;
  orderId: string;
  orderNumber: string;
  totalAmount: string;
  locale?: L;
}

export const orderPlacedEmail = (
  ctx: OrderEmailContext & { items: Array<{ name: string; quantity: number; price: string }>; expiryHours: number },
): Email => {
  const lines = (l: L) => ctx.items.map((i) => `  • ${i.quantity} × ${i.name} @ ${money(i.price, l)}`).join("\n");
  const link = `${frontendUrl()}/orders/${ctx.orderId}`;
  return pick(
    ctx.locale,
    {
      subject: `Order ${ctx.orderNumber} received`,
      body: `Hi ${ctx.buyerName},

Thanks for your order! Here's a summary:

${lines("en")}

Total: ${money(ctx.totalAmount, "en")} (VAT included)

Your order is reserved for ${ctx.expiryHours} hours. Complete payment here:
${link}${SIG_EN}`,
    },
    {
      subject: `تم استلام الطلب ${ctx.orderNumber}`,
      body: `مرحباً ${ctx.buyerName}،

شكراً لطلبك! إليك الملخص:

${lines("ar")}

الإجمالي: ${money(ctx.totalAmount, "ar")} (شامل ضريبة القيمة المضافة)

طلبك محجوز لمدة ${ctx.expiryHours} ساعة. أكمل الدفع من هنا:
${link}${SIG_AR}`,
    },
  );
};

const STATUS_COPY: Partial<Record<OrderStatus, { en: string; ar: string }>> = {
  PAID: { en: "Payment received. Your sellers are preparing your items.", ar: "تم استلام الدفع. يقوم البائعون بتجهيز منتجاتك." },
  PROCESSING: { en: "Your order is being prepared for shipment.", ar: "يتم تجهيز طلبك للشحن." },
  SHIPPED: { en: "Everything in your order has shipped.", ar: "تم شحن جميع منتجات طلبك." },
  DELIVERED: { en: "Your order has been delivered. Enjoy!", ar: "تم توصيل طلبك. نتمنى أن ينال إعجابك!" },
  CANCELLED: {
    en: "Your order has been cancelled. If you had paid, the amount is on its way back to your card.",
    ar: "تم إلغاء طلبك. إذا كنت قد دفعت، فسيُعاد المبلغ إلى بطاقتك.",
  },
  REFUNDED: {
    en: "Your order has been refunded to the original payment method. Banks usually show it within 3 to 14 days.",
    ar: "تم استرداد مبلغ طلبك إلى وسيلة الدفع الأصلية. يظهر عادةً خلال 3 إلى 14 يوماً حسب البنك.",
  },
};

const STATUS_AR: Record<OrderStatus, string> = {
  PENDING: "بانتظار الدفع",
  PAID: "مدفوع",
  PROCESSING: "قيد التجهيز",
  SHIPPED: "تم الشحن",
  DELIVERED: "تم التوصيل",
  CANCELLED: "ملغي",
  REFUNDED: "مسترد",
};

export const orderStatusEmail = (ctx: OrderEmailContext & { status: OrderStatus; notes?: string | null }): Email => {
  const copy = STATUS_COPY[ctx.status];
  const link = `${frontendUrl()}/orders/${ctx.orderId}`;
  return pick(
    ctx.locale,
    {
      subject: `Order ${ctx.orderNumber}: ${ctx.status.toLowerCase()}`,
      body: `Hi ${ctx.buyerName},

${copy?.en ?? `Your order status is now ${ctx.status}.`}
${ctx.notes ? `\nNote: ${ctx.notes}\n` : ""}
Order total: ${money(ctx.totalAmount, "en")}
View your order: ${link}${SIG_EN}`,
    },
    {
      subject: `الطلب ${ctx.orderNumber}: ${STATUS_AR[ctx.status]}`,
      body: `مرحباً ${ctx.buyerName}،

${copy?.ar ?? `حالة طلبك الآن: ${STATUS_AR[ctx.status]}.`}
${ctx.notes ? `\nملاحظة: ${ctx.notes}\n` : ""}
إجمالي الطلب: ${money(ctx.totalAmount, "ar")}
عرض الطلب: ${link}${SIG_AR}`,
    },
  );
};

export const supplierNewOrderEmail = (ctx: {
  supplierName: string;
  orderId: string;
  orderNumber: string;
  items: Array<{ name: string; quantity: number }>;
  locale?: L;
}): Email => {
  const lines = ctx.items.map((i) => `  • ${i.quantity} × ${i.name}`).join("\n");
  const link = `${frontendUrl()}/supplier/orders/${ctx.orderId}`;
  return pick(
    ctx.locale,
    {
      subject: `New paid order ${ctx.orderNumber} to fulfil`,
      body: `Hi ${ctx.supplierName},

A buyer has paid for an order that includes your products:

${lines}

Ship it from your dashboard: ${link}${SIG_EN}`,
    },
    {
      subject: `طلب مدفوع جديد ${ctx.orderNumber} بانتظار الشحن`,
      body: `مرحباً ${ctx.supplierName}،

قام أحد المشترين بدفع طلب يتضمن منتجاتك:

${lines}

اشحنه من لوحة التحكم: ${link}${SIG_AR}`,
    },
  );
};

export const accountStatusEmail = (name: string, suspended: boolean, reason?: string, locale?: L): Email =>
  suspended
    ? pick(
        locale,
        {
          subject: "Your Marketplace account has been suspended",
          body: `Hi ${name},

Your account has been suspended by an administrator.${reason ? `\n\nReason: ${reason}` : ""}

If you believe this is a mistake, reply to this email.${SIG_EN}`,
        },
        {
          subject: "تم إيقاف حسابك في ماركت بليس",
          body: `مرحباً ${name}،

تم إيقاف حسابك من قبل الإدارة.${reason ? `\n\nالسبب: ${reason}` : ""}

إذا كنت تعتقد أن هذا خطأ، يرجى الرد على هذه الرسالة.${SIG_AR}`,
        },
      )
    : pick(
        locale,
        {
          subject: "Your Marketplace account has been reinstated",
          body: `Hi ${name},

Your account has been reinstated. You can sign in again at ${frontendUrl()}/login.${SIG_EN}`,
        },
        {
          subject: "تمت إعادة تفعيل حسابك في ماركت بليس",
          body: `مرحباً ${name}،

تمت إعادة تفعيل حسابك. يمكنك تسجيل الدخول مجدداً عبر ${frontendUrl()}/login.${SIG_AR}`,
        },
      );

export const passwordResetEmail = (name: string, token: string, locale?: L): Email => {
  const link = `${frontendUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  return pick(
    locale,
    {
      subject: "Reset your Marketplace password",
      body: `Hi ${name},

Someone (hopefully you) asked to reset your Marketplace password. Use this link within ${env.PASSWORD_RESET_TTL_MINUTES} minutes:

${link}

If you didn't ask for this, ignore this email: your password stays the same.${SIG_EN}`,
    },
    {
      subject: "إعادة تعيين كلمة المرور",
      body: `مرحباً ${name}،

طلب أحدهم (نأمل أنك أنت) إعادة تعيين كلمة مرور حسابك. استخدم هذا الرابط خلال ${env.PASSWORD_RESET_TTL_MINUTES} دقيقة:

${link}

إذا لم تطلب ذلك، تجاهل هذه الرسالة وستبقى كلمة المرور كما هي.${SIG_AR}`,
    },
  );
};

export const passwordChangedEmail = (name: string, locale?: L): Email =>
  pick(
    locale,
    {
      subject: "Your Marketplace password was changed",
      body: `Hi ${name},

Your password was just changed and every other session was signed out.

If this wasn't you, reset your password right away at ${frontendUrl()}/forgot-password and reply to this email.${SIG_EN}`,
    },
    {
      subject: "تم تغيير كلمة المرور",
      body: `مرحباً ${name}،

تم تغيير كلمة مرور حسابك للتو، وتم تسجيل الخروج من جميع الجلسات الأخرى.

إذا لم تكن أنت، أعد تعيين كلمة المرور فوراً عبر ${frontendUrl()}/forgot-password وقم بالرد على هذه الرسالة.${SIG_AR}`,
    },
  );
