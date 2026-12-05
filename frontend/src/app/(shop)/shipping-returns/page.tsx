import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage, type ContentSection } from "@/components/common/ContentPage";
import { SITE } from "@/constants/site";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Shipping & returns"), description: t("Free shipping on every order and {count}-day returns.", { count: SITE.returnDays }) };
}

const days = SITE.returnDays;

const EN: ContentSection[] = [
  {
    id: "shipping",
    title: "Shipping",
    body: (
      <>
        <p>Shipping is free on every order delivered within Saudi Arabia. Each seller ships their own items, usually within 1 to 3 working days of payment, so an order from several stores may arrive in several parcels.</p>
        <p>Delivery times depend on the courier and your city. Remote areas may take longer.</p>
      </>
    ),
  },
  {
    id: "tracking",
    title: "Tracking your order",
    body: (
      <p>When a seller ships, they add the courier and tracking number to your order. Follow it from <Link href="/orders">My orders</Link>, or use <Link href="/track-order">Track order</Link> with your order number and email.</p>
    ),
  },
  {
    id: "cancellations",
    title: "Cancelling an order",
    body: (
      <ul>
        <li>Unpaid orders can be cancelled at any time from your order page, and unpaid orders are cancelled automatically when the payment window ends.</li>
        <li>Paid orders can be cancelled from your order page until any seller starts shipping. The full amount is refunded to your card automatically.</li>
        <li>After shipping has started, use your right to withdraw below.</li>
      </ul>
    ),
  },
  {
    id: "withdrawal",
    title: `Your ${days}-day right to withdraw`,
    body: (
      <>
        <p>Under the Saudi E-Commerce Law you can withdraw from a purchase within {days} days of receiving it, without giving a reason, as long as the item is unused and in its original condition and packaging.</p>
        <p>This right doesn&apos;t apply, as the law allows, to:</p>
        <ul>
          <li>items made or customised to your specifications;</li>
          <li>perishable goods such as food and flowers;</li>
          <li>sealed audio, video, software or digital content once unsealed or downloaded;</li>
          <li>personal care, hygiene and cosmetic products once opened;</li>
          <li>newspapers, magazines and publications.</li>
        </ul>
        <p>To withdraw, <Link href="/contact">contact us</Link> with your order number within the {days} days. Unless the item is faulty or wrong, the cost of sending it back is yours.</p>
      </>
    ),
  },
  {
    id: "faulty",
    title: "Faulty or wrong items",
    body: (
      <p>If an item arrives damaged, faulty or different from its description, contact us as soon as you can with your order number and photos. The seller will replace or repair it, or you get a full refund, and you won&apos;t pay any return shipping. This applies even after the {days}-day period, under consumer protection law and the seller&apos;s warranty.</p>
    ),
  },
  {
    id: "refunds",
    title: "Refunds",
    body: (
      <>
        <p>Refunds go back to the card or wallet you paid with, in Saudi riyals. We start the refund within the period the law requires once the return is approved; your bank usually shows it within 3 to 14 working days.</p>
        <p>If only part of an order is returned, only those items are refunded.</p>
      </>
    ),
  },
];

const AR: ContentSection[] = [
  {
    id: "shipping",
    title: "الشحن",
    body: (
      <>
        <p>الشحن مجاني لجميع الطلبات داخل المملكة العربية السعودية. يشحن كل بائع منتجاته بنفسه، عادةً خلال يوم إلى ثلاثة أيام عمل من الدفع، لذا قد يصل الطلب الذي يضم منتجات من عدة متاجر في أكثر من شحنة.</p>
        <p>تعتمد مدة التوصيل على شركة الشحن ومدينتك، وقد تستغرق المناطق النائية وقتاً أطول.</p>
      </>
    ),
  },
  {
    id: "tracking",
    title: "تتبّع طلبك",
    body: (
      <p>عند الشحن يضيف البائع شركة الشحن ورقم التتبع إلى طلبك. تابعه من <Link href="/orders">طلباتي</Link>، أو استخدم <Link href="/track-order">تتبّع الطلب</Link> برقم الطلب وبريدك الإلكتروني.</p>
    ),
  },
  {
    id: "cancellations",
    title: "إلغاء الطلب",
    body: (
      <ul>
        <li>يمكن إلغاء الطلبات غير المدفوعة في أي وقت من صفحة الطلب، وتُلغى تلقائياً عند انتهاء مهلة الدفع.</li>
        <li>يمكن إلغاء الطلبات المدفوعة من صفحة الطلب قبل أن يبدأ أي بائع الشحن، ويُعاد المبلغ كاملاً إلى بطاقتك تلقائياً.</li>
        <li>بعد بدء الشحن، استخدم حقك في العدول الموضّح أدناه.</li>
      </ul>
    ),
  },
  {
    id: "withdrawal",
    title: `حقك في العدول خلال ${days} أيام`,
    body: (
      <>
        <p>وفقاً لنظام التجارة الإلكترونية السعودي يحق لك العدول عن الشراء خلال {days} أيام من استلام المنتج دون إبداء سبب، بشرط ألا يكون مستخدماً وأن يكون بحالته وتغليفه الأصليين.</p>
        <p>ولا ينطبق هذا الحق، وفق ما يسمح به النظام، على:</p>
        <ul>
          <li>المنتجات المصنوعة أو المعدّلة حسب مواصفاتك؛</li>
          <li>السلع سريعة التلف مثل الأطعمة والزهور؛</li>
          <li>التسجيلات الصوتية والمرئية والبرامج والمحتوى الرقمي بعد فتحها أو تنزيلها؛</li>
          <li>منتجات العناية الشخصية والنظافة ومستحضرات التجميل بعد فتحها؛</li>
          <li>الصحف والمجلات والمطبوعات.</li>
        </ul>
        <p>للعدول، <Link href="/contact">تواصل معنا</Link> برقم الطلب خلال {days} أيام. وما لم يكن المنتج معيباً أو غير مطابق، تتحمل أنت تكلفة إعادة الشحن.</p>
      </>
    ),
  },
  {
    id: "faulty",
    title: "المنتجات المعيبة أو غير المطابقة",
    body: (
      <p>إذا وصلك منتج تالف أو معيب أو مختلف عن وصفه، تواصل معنا في أقرب وقت مع رقم الطلب وصور المنتج. سيستبدله البائع أو يصلحه، أو تسترد المبلغ كاملاً، دون أن تتحمل تكلفة الإرجاع. وينطبق ذلك حتى بعد انقضاء مدة {days} أيام وفق أنظمة حماية المستهلك وضمان البائع.</p>
    ),
  },
  {
    id: "refunds",
    title: "الاسترداد",
    body: (
      <>
        <p>يُعاد المبلغ بالريال السعودي إلى البطاقة أو المحفظة التي دفعت بها. نبدأ إجراءات الاسترداد خلال المدة النظامية بعد الموافقة على الإرجاع، ويظهر المبلغ عادةً خلال 3 إلى 14 يوم عمل حسب البنك.</p>
        <p>إذا أُرجع جزء من الطلب فقط، يُسترد ثمن تلك المنتجات فقط.</p>
      </>
    ),
  },
];

export default async function ShippingReturnsPage() {
  const { t, locale } = await getI18n();
  return (
    <ContentPage
      eyebrow={t("Shipping & returns")}
      title={t("Shipping & returns")}
      description={t("Free shipping across the Kingdom, tracking for every parcel, and {count} days to change your mind.", { count: days })}
      updated={SITE.legalUpdated}
      sections={locale === "ar" ? AR : EN}
    />
  );
}
