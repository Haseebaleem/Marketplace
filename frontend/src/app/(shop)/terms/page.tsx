import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage, type ContentSection } from "@/components/common/ContentPage";
import { SITE } from "@/constants/site";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Terms & conditions"), description: t("The terms that apply when you use Marketplace.") };
}

const registration = () => [SITE.crNumber && `CR ${SITE.crNumber}`, SITE.vatNumber && `VAT ${SITE.vatNumber}`].filter(Boolean).join(" · ");

function en(): ContentSection[] {
  const reg = registration();
  return [
    {
      id: "about",
      title: "About these terms",
      body: (
        <>
          <p>{SITE.name} (&quot;we&quot;, &quot;us&quot;) is operated by {SITE.legalName}, a company registered in the Kingdom of Saudi Arabia{reg ? ` (${reg})` : ""}. We run an online marketplace where independent sellers list products and buyers purchase them.</p>
          <p>These terms are issued in line with the E-Commerce Law (Royal Decree M/126 of 1440H) and its Implementing Regulations. By creating an account or placing an order you agree to them and to our <Link href="/privacy">privacy policy</Link>.</p>
          <p>These terms are available in Arabic and English. If the two differ, the Arabic version prevails.</p>
        </>
      ),
    },
    {
      id: "accounts",
      title: "Your account and identity",
      body: (
        <ul>
          <li>You must be at least 18 years old, or use the marketplace under the supervision of a parent or guardian.</li>
          <li>You must give accurate information and keep it up to date. You are responsible for your password and for activity on your account.</li>
          <li>Sellers must verify their identity through Nafath (the National Single Sign-On) before listing products. Buyers may verify optionally to sign in with Nafath.</li>
          <li>One national ID or Iqama can be linked to one account only. We may suspend accounts that break these terms, act fraudulently or put other users at risk.</li>
        </ul>
      ),
    },
    {
      id: "buying",
      title: "Prices, payment and orders",
      body: (
        <ul>
          <li>All prices are in Saudi riyals and include 15% value added tax (VAT). Prices shown in US dollars are an approximate conversion for convenience; you are always charged in SAR.</li>
          <li>Payments are processed by Moyasar, a payment company licensed by the Saudi Central Bank (SAMA), using mada, Visa, Mastercard or Apple Pay. We never see or store your full card details.</li>
          <li>A contract of sale is formed between you and the seller when your payment is confirmed. Stock is reserved when you place the order and released if it isn&apos;t paid in time.</li>
          <li>Before you pay, the checkout shows the products, their sellers, the total price including VAT, and the delivery cost, as the E-Commerce Law requires.</li>
          <li>Your order confirmation and a summary of its terms are emailed to you and kept in your account.</li>
        </ul>
      ),
    },
    {
      id: "delivery",
      title: "Delivery, cancellation and returns",
      body: (
        <p>Delivery, your {SITE.returnDays}-day right to withdraw, exceptions to it, and how refunds work are described in our <Link href="/shipping-returns">Shipping &amp; returns</Link> policy, which forms part of these terms.</p>
      ),
    },
    {
      id: "selling",
      title: "Selling",
      body: (
        <ul>
          <li>Sellers must hold any licence their business needs (such as a commercial registration or freelance document) and comply with Saudi law, including consumer protection and product safety rules.</li>
          <li>Listings must describe products accurately, in clear language, with the full price including VAT. Prohibited and restricted goods may not be listed.</li>
          <li>Sellers ship their own orders, add tracking, and handle withdrawals and returns as set out in our policy.</li>
          <li>Sellers are responsible for their own tax obligations, including VAT registration and e-invoicing where applicable.</li>
        </ul>
      ),
    },
    {
      id: "reviews",
      title: "Reviews and content",
      body: (
        <ul>
          <li>Only buyers whose order was delivered can review a product. Reviews must be honest and must not contain offensive, misleading or personal content.</li>
          <li>We may hide content that breaks these rules. Sellers may not offer incentives for reviews or write reviews of their own products.</li>
        </ul>
      ),
    },
    {
      id: "liability",
      title: "Our responsibility",
      body: (
        <>
          <p>Products are sold by independent sellers, who are responsible for them. We provide the marketplace, process payments, and help resolve disputes between buyers and sellers.</p>
          <p>Nothing in these terms limits rights you have as a consumer under Saudi law.</p>
        </>
      ),
    },
    {
      id: "law",
      title: "Governing law and complaints",
      body: (
        <>
          <p>These terms are governed by the laws of the Kingdom of Saudi Arabia. Disputes are settled by the competent courts in the Kingdom.</p>
          <p>Please contact us first at <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a> or through our <Link href="/contact">contact page</Link>. If we can&apos;t resolve your complaint, you can contact the Ministry of Commerce (call 1900 or use the Balagh Tejari app).</p>
          <p>We may update these terms. We will show the date of the latest version at the top of this page and tell you about significant changes.</p>
        </>
      ),
    },
  ];
}

function ar(): ContentSection[] {
  const reg = registration();
  return [
    {
      id: "about",
      title: "حول هذه الشروط",
      body: (
        <>
          <p>تُدار منصة {SITE.name} (&quot;نحن&quot;) من قبل {SITE.legalName}، وهي منشأة مسجلة في المملكة العربية السعودية{reg ? <> (<bdi>{reg}</bdi>)</> : ""}. نحن نشغّل سوقاً إلكترونياً يعرض فيه بائعون مستقلون منتجاتهم ويشتريها المشترون.</p>
          <p>صدرت هذه الشروط وفقاً لنظام التجارة الإلكترونية الصادر بالمرسوم الملكي رقم (م/126) لعام 1440هـ ولائحته التنفيذية. بإنشاء حساب أو تقديم طلب فإنك توافق عليها وعلى <Link href="/privacy">سياسة الخصوصية</Link>.</p>
          <p>تتوفر هذه الشروط باللغتين العربية والإنجليزية، وفي حال الاختلاف يُعتمد النص العربي.</p>
        </>
      ),
    },
    {
      id: "accounts",
      title: "حسابك وهويتك",
      body: (
        <ul>
          <li>يجب ألا يقل عمرك عن 18 عاماً، أو أن تستخدم المنصة بإشراف وليّ أمرك.</li>
          <li>يجب تقديم معلومات صحيحة وتحديثها. أنت مسؤول عن كلمة المرور وعن أي نشاط يتم عبر حسابك.</li>
          <li>يجب على البائعين توثيق هويتهم عبر نفاذ (النفاذ الوطني الموحد) قبل عرض المنتجات، ويمكن للمشترين التوثيق اختيارياً لتسجيل الدخول عبر نفاذ.</li>
          <li>لا يجوز ربط رقم الهوية الوطنية أو الإقامة بأكثر من حساب واحد. يحق لنا إيقاف الحسابات المخالفة لهذه الشروط أو التي تمارس الاحتيال أو تعرّض المستخدمين الآخرين للخطر.</li>
        </ul>
      ),
    },
    {
      id: "buying",
      title: "الأسعار والدفع والطلبات",
      body: (
        <ul>
          <li>جميع الأسعار بالريال السعودي وتشمل ضريبة القيمة المضافة بنسبة 15%. الأسعار المعروضة بالدولار الأمريكي تحويل تقريبي للتسهيل فقط، ويتم التحصيل دائماً بالريال السعودي.</li>
          <li>تتم معالجة المدفوعات عبر ميسر، وهي شركة مدفوعات مرخّصة من البنك المركزي السعودي (ساما)، باستخدام مدى أو فيزا أو ماستركارد أو Apple Pay. لا نطّلع على بيانات بطاقتك كاملة ولا نحفظها.</li>
          <li>ينعقد عقد البيع بينك وبين البائع عند تأكيد الدفع. تُحجز الكمية عند تقديم الطلب ويُلغى الحجز إذا لم يتم الدفع في الوقت المحدد.</li>
          <li>قبل الدفع تعرض صفحة إتمام الطلب المنتجات وبائعيها والسعر الإجمالي شاملاً الضريبة وتكلفة التوصيل، وفقاً لما يشترطه نظام التجارة الإلكترونية.</li>
          <li>يُرسل إليك تأكيد الطلب وملخص شروطه عبر البريد الإلكتروني ويُحفظ في حسابك.</li>
        </ul>
      ),
    },
    {
      id: "delivery",
      title: "التوصيل والإلغاء والإرجاع",
      body: (
        <p>توضّح سياسة <Link href="/shipping-returns">الشحن والإرجاع</Link> التوصيل، وحقك في العدول عن الشراء خلال {SITE.returnDays} أيام، والاستثناءات منه، وآلية الاسترداد، وهي جزء لا يتجزأ من هذه الشروط.</p>
      ),
    },
    {
      id: "selling",
      title: "البيع",
      body: (
        <ul>
          <li>يجب أن يحمل البائع أي ترخيص يتطلبه نشاطه (مثل السجل التجاري أو وثيقة العمل الحر) وأن يلتزم بالأنظمة السعودية، بما فيها أنظمة حماية المستهلك وسلامة المنتجات.</li>
          <li>يجب أن تصف المنتجات بدقة وبلغة واضحة مع السعر الكامل شاملاً الضريبة. يُمنع عرض السلع المحظورة أو المقيّدة.</li>
          <li>يشحن البائعون طلباتهم بأنفسهم ويضيفون رقم التتبع، ويتعاملون مع طلبات العدول والإرجاع وفق سياستنا.</li>
          <li>البائع مسؤول عن التزاماته الضريبية، بما في ذلك التسجيل في ضريبة القيمة المضافة والفوترة الإلكترونية عند انطباقها.</li>
        </ul>
      ),
    },
    {
      id: "reviews",
      title: "التقييمات والمحتوى",
      body: (
        <ul>
          <li>لا يقيّم المنتج إلا المشتري الذي تم توصيل طلبه. يجب أن تكون التقييمات صادقة وخالية من المحتوى المسيء أو المضلل أو البيانات الشخصية.</li>
          <li>يحق لنا إخفاء المحتوى المخالف. لا يجوز للبائعين تقديم حوافز مقابل التقييمات أو تقييم منتجاتهم بأنفسهم.</li>
        </ul>
      ),
    },
    {
      id: "liability",
      title: "مسؤوليتنا",
      body: (
        <>
          <p>يبيع المنتجات بائعون مستقلون وهم مسؤولون عنها. نحن نوفّر المنصة ونعالج المدفوعات ونساعد في حل النزاعات بين المشترين والبائعين.</p>
          <p>لا يحدّ أي شيء في هذه الشروط من حقوقك بصفتك مستهلكاً وفق الأنظمة السعودية.</p>
        </>
      ),
    },
    {
      id: "law",
      title: "النظام الحاكم والشكاوى",
      body: (
        <>
          <p>تخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتختص المحاكم المختصة في المملكة بالفصل في أي نزاع.</p>
          <p>يرجى التواصل معنا أولاً عبر <a href={`mailto:${SITE.supportEmail}`}><bdi>{SITE.supportEmail}</bdi></a> أو من خلال <Link href="/contact">صفحة التواصل</Link>. وإذا لم نتمكن من حل شكواك، يمكنك التواصل مع وزارة التجارة (الرقم 1900 أو تطبيق بلاغ تجاري).</p>
          <p>قد نحدّث هذه الشروط، وسنعرض تاريخ آخر إصدار أعلى هذه الصفحة ونبلغك بالتغييرات الجوهرية.</p>
        </>
      ),
    },
  ];
}

export default async function TermsPage() {
  const { t, locale } = await getI18n();
  return (
    <ContentPage
      eyebrow={t("Terms & conditions")}
      title={t("Terms & conditions")}
      description={t("These terms apply when you use {name} to buy or sell. Please read them carefully.", { name: SITE.name })}
      updated={SITE.legalUpdated}
      sections={locale === "ar" ? ar() : en()}
    />
  );
}
