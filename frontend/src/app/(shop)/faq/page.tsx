import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { PageHero } from "@/components/common/ContentPage";
import { SITE } from "@/constants/site";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("FAQ"), description: t("Answers about orders, payments, shipping, returns and selling.") };
}

type Group = { title: string; items: Array<{ q: string; a: ReactNode }> };

const EN: Group[] = [
  {
    title: "Orders & payment",
    items: [
      { q: "Can I buy from several stores in one order?", a: "Yes. Add products from any store to your cart and pay once at checkout. Each seller then ships their own items." },
      { q: "Which payment methods do you accept?", a: "mada, Visa, Mastercard and Apple Pay, processed by Moyasar, a payment company licensed by the Saudi Central Bank (SAMA). We never see or store your card details." },
      { q: "Which currency am I charged in?", a: "Always Saudi riyals (SAR). You can view prices in US dollars, but those are approximate (1 USD = 3.75 SAR) and your bank may show a slightly different amount." },
      { q: "Do prices include VAT?", a: "Yes. Every price on the site includes 15% VAT. The VAT portion is shown at checkout and on your order." },
      { q: "When is my stock reserved?", a: "As soon as you place the order. Unpaid orders are cancelled automatically after a while so the stock goes back on sale." },
      { q: "Can I cancel an order?", a: <>Yes, from your <Link href="/orders">orders page</Link>, until the seller starts shipping. If you already paid, the full amount goes back to your card.</> },
    ],
  },
  {
    title: "Shipping & tracking",
    items: [
      { q: "How much is shipping?", a: "Shipping is free on every order within Saudi Arabia." },
      { q: "How do I track my order?", a: <>Open the order from <Link href="/orders">My orders</Link>, or use <Link href="/track-order">Track order</Link> with your order number and email. Each seller adds a tracking number when they ship.</> },
      { q: "Why did my order arrive in several parcels?", a: "Each store ships its own products, so an order with items from three stores arrives in three parcels." },
    ],
  },
  {
    title: "Returns & refunds",
    items: [
      { q: "What is your return policy?", a: <>Under the Saudi E-Commerce Law you can withdraw from a purchase within {SITE.returnDays} days of receiving it, with some exceptions. Faulty or wrong items can always be returned. See <Link href="/shipping-returns">Shipping & returns</Link>.</> },
      { q: "How long do refunds take?", a: "Refunds go back to the card or wallet you paid with. Banks usually show them within 3 to 14 working days." },
    ],
  },
  {
    title: "Account & identity",
    items: [
      { q: "What is Nafath and why do you use it?", a: "Nafath is the Saudi national single sign-on run by the National Information Center. Sellers must verify their identity with it before listing products, so you always know who you are buying from. Buyers can use it to sign in without a password." },
      { q: "Do you store my national ID number?", a: <>No. We keep only a one-way fingerprint of it, the last four digits and your verified name. See our <Link href="/privacy">privacy policy</Link>.</> },
      { q: "I forgot my password.", a: <>Use <Link href="/forgot-password">Forgot password</Link> on the sign-in page and we&apos;ll email you a reset link, or sign in with Nafath if your account is verified.</> },
      { q: "Who can write a review?", a: "Only buyers whose order with that product was delivered. That way every review comes from a real customer." },
    ],
  },
  {
    title: "Selling",
    items: [
      { q: "How do I open a store?", a: <><Link href="/register?role=SUPPLIER">Create a seller account</Link>, verify your identity with Nafath, add your store name and logo, and list your first product. Opening a store is free.</> },
      { q: "Who ships the orders?", a: "You do. When an order is paid you get an email, then you pack it, ship it and add the tracking number in your seller centre." },
    ],
  },
];

const AR: Group[] = [
  {
    title: "الطلبات والدفع",
    items: [
      { q: "هل يمكنني الشراء من عدة متاجر في طلب واحد؟", a: "نعم. أضف منتجات من أي متجر إلى سلتك وادفع مرة واحدة عند إتمام الطلب، ثم يشحن كل بائع منتجاته." },
      { q: "ما طرق الدفع المتاحة؟", a: "مدى وفيزا وماستركارد وApple Pay، وتتم المعالجة عبر ميسر، وهي شركة مدفوعات مرخّصة من البنك المركزي السعودي (ساما). لا نطّلع على بيانات بطاقتك ولا نحفظها." },
      { q: "بأي عملة يتم الدفع؟", a: "بالريال السعودي دائماً. يمكنك عرض الأسعار بالدولار الأمريكي، لكنها تقريبية (1 دولار = 3.75 ريال) وقد يظهر مبلغ مختلف قليلاً في كشف حسابك." },
      { q: "هل تشمل الأسعار ضريبة القيمة المضافة؟", a: "نعم. جميع الأسعار في الموقع تشمل ضريبة القيمة المضافة بنسبة 15%، ويظهر مبلغ الضريبة عند إتمام الطلب وفي صفحة الطلب." },
      { q: "متى تُحجز الكمية؟", a: "بمجرد تقديم الطلب. تُلغى الطلبات غير المدفوعة تلقائياً بعد مدة لتعود الكمية للبيع." },
      { q: "هل يمكنني إلغاء الطلب؟", a: <>نعم، من <Link href="/orders">صفحة طلباتك</Link> قبل أن يبدأ البائع الشحن. وإن كنت قد دفعت، يُعاد المبلغ كاملاً إلى بطاقتك.</> },
    ],
  },
  {
    title: "الشحن والتتبع",
    items: [
      { q: "كم تكلفة الشحن؟", a: "الشحن مجاني لجميع الطلبات داخل المملكة العربية السعودية." },
      { q: "كيف أتتبّع طلبي؟", a: <>افتح الطلب من <Link href="/orders">طلباتي</Link>، أو استخدم <Link href="/track-order">تتبّع الطلب</Link> برقم الطلب وبريدك الإلكتروني. يضيف كل بائع رقم التتبع عند الشحن.</> },
      { q: "لماذا وصل طلبي في عدة شحنات؟", a: "يشحن كل متجر منتجاته بنفسه، لذا يصل الطلب الذي يضم منتجات من ثلاثة متاجر في ثلاث شحنات." },
    ],
  },
  {
    title: "الإرجاع والاسترداد",
    items: [
      { q: "ما سياسة الإرجاع؟", a: <>وفقاً لنظام التجارة الإلكترونية السعودي يحق لك العدول عن الشراء خلال {SITE.returnDays} أيام من الاستلام، مع بعض الاستثناءات. ويمكن دائماً إرجاع المنتجات المعيبة أو غير المطابقة. راجع <Link href="/shipping-returns">الشحن والإرجاع</Link>.</> },
      { q: "كم يستغرق الاسترداد؟", a: "يُعاد المبلغ إلى البطاقة أو المحفظة التي دفعت بها، ويظهر عادةً خلال 3 إلى 14 يوم عمل حسب البنك." },
    ],
  },
  {
    title: "الحساب والهوية",
    items: [
      { q: "ما هو نفاذ ولماذا تستخدمونه؟", a: "نفاذ هو النفاذ الوطني الموحد الذي يديره مركز المعلومات الوطني. يجب على البائعين توثيق هويتهم عبره قبل عرض المنتجات، لتعرف دائماً ممن تشتري. ويمكن للمشترين استخدامه لتسجيل الدخول دون كلمة مرور." },
      { q: "هل تحفظون رقم هويتي؟", a: <>لا. نحفظ بصمة مشفّرة أحادية الاتجاه فقط، وآخر أربعة أرقام، واسمك الموثّق. راجع <Link href="/privacy">سياسة الخصوصية</Link>.</> },
      { q: "نسيت كلمة المرور.", a: <>استخدم <Link href="/forgot-password">نسيت كلمة المرور</Link> في صفحة تسجيل الدخول وسنرسل لك رابط إعادة التعيين، أو سجّل الدخول عبر نفاذ إن كان حسابك موثّقاً.</> },
      { q: "من يمكنه كتابة تقييم؟", a: "فقط المشترون الذين تم توصيل طلبهم لهذا المنتج، ليكون كل تقييم من عميل حقيقي." },
    ],
  },
  {
    title: "البيع",
    items: [
      { q: "كيف أفتح متجراً؟", a: <><Link href="/register?role=SUPPLIER">أنشئ حساب بائع</Link>، ووثّق هويتك عبر نفاذ، وأضف اسم متجرك وشعاره، ثم اعرض أول منتج. فتح المتجر مجاني.</> },
      { q: "من يشحن الطلبات؟", a: "أنت. عند دفع الطلب تصلك رسالة بريد إلكتروني، ثم تجهّزه وتشحنه وتضيف رقم التتبع في مركز البائع." },
    ],
  },
];

export default async function FaqPage() {
  const { t, locale } = await getI18n();
  const groups = locale === "ar" ? AR : EN;
  return (
    <>
      <PageHero eyebrow={t("Help centre")} title={t("Frequently asked questions")} description={t("Quick answers about orders, payments, shipping, returns and selling.")} />
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="mb-3 text-lg font-semibold">{g.title}</h2>
            <div className="divide-y rounded-2xl border bg-card shadow-elev">
              {g.items.map((item) => (
                <details key={item.q} className="group px-5 [&_a]:font-medium [&_a]:text-primary [&_a:hover]:underline">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="pb-4 text-sm leading-relaxed text-muted-foreground">{item.a}</div>
                </details>
              ))}
            </div>
          </section>
        ))}
        <div className="rounded-2xl border bg-sidebar p-6 text-center">
          <p className="font-semibold">{t("Still need help?")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("Our team is available {hours}.", { hours: t(SITE.supportHours) })}</p>
          <Link href="/contact" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">{t("Contact us")}</Link>
        </div>
      </div>
    </>
  );
}
