import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage, type ContentSection } from "@/components/common/ContentPage";
import { SITE } from "@/constants/site";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Privacy policy"), description: t("What personal data we collect, why, and your rights under the Saudi Personal Data Protection Law.") };
}

const email = <a href={`mailto:${SITE.supportEmail}`}><bdi>{SITE.supportEmail}</bdi></a>;

const EN: ContentSection[] = [
  {
    id: "controller",
    title: "Who we are",
    body: (
      <p>{SITE.legalName} is the controller of the personal data processed on {SITE.name}. This policy explains how we handle it under the Personal Data Protection Law (PDPL, Royal Decree M/19 of 1443H) and its Implementing Regulations, supervised by the Saudi Data &amp; AI Authority (SDAIA). Questions go to {email}.</p>
    ),
  },
  {
    id: "collect",
    title: "What we collect",
    body: (
      <ul>
        <li><strong>Account details:</strong> your name, email address, phone number, language preference and a securely hashed password (we never see or store the password itself).</li>
        <li><strong>Identity (Nafath):</strong> when you verify with Nafath we receive your verified name in Arabic and English. We do not store your national ID or Iqama number: we keep only a one-way keyed fingerprint of it (to stop one identity being linked to two accounts) and its last four digits.</li>
        <li><strong>Order details:</strong> the products you buy, your shipping address and phone number, and payment status.</li>
        <li><strong>Payment:</strong> card payments are handled by Moyasar. We receive only the payment reference, status, method (for example mada) and amount, never your card number or security code.</li>
        <li><strong>Things you post:</strong> product reviews, and messages you send us through the contact form.</li>
        <li><strong>Sellers:</strong> store name, description, logo and product listings.</li>
        <li><strong>Security data:</strong> IP addresses for sign-ins and other sensitive actions, kept to prevent fraud and abuse.</li>
      </ul>
    ),
  },
  {
    id: "use",
    title: "Why we use it",
    body: (
      <ul>
        <li><strong>To perform our contract with you:</strong> running your account, processing orders and payments, and letting sellers ship to you.</li>
        <li><strong>To meet legal obligations:</strong> verifying sellers&apos; identity, keeping accounting and tax records, and answering lawful requests from authorities.</li>
        <li><strong>Our legitimate interest:</strong> keeping the marketplace safe by detecting fraud, abuse and attempts to break into accounts.</li>
        <li>To send emails you need (order updates, password resets, account notices) in your chosen language. We don&apos;t send marketing emails.</li>
      </ul>
    ),
  },
  {
    id: "sharing",
    title: "Who we share it with",
    body: (
      <>
        <p><strong>Sellers</strong> see the name, shipping address, phone number and items of orders they need to ship, and nothing else about you.</p>
        <p><strong>Service providers</strong> process data on our behalf and only as needed: Moyasar (payments), the National Information Center through Nafath (identity verification), and our hosting and email providers.</p>
        <p>Reviews show your first name and last initial only. We never sell your personal data.</p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "Where your data is stored",
    body: (
      <p>We aim to store personal data in the Kingdom. If any provider processes data outside the Kingdom, we do so only as the PDPL and its Regulations on Personal Data Transfer allow, with appropriate safeguards.</p>
    ),
  },
  {
    id: "storage",
    title: "Cookies and local storage",
    body: (
      <p>We don&apos;t use advertising or tracking cookies. We set cookies only for your language and currency choice, and your browser stores your sign-in session, light/dark theme and recently viewed products locally. Only the session is sent to us, to sign you in.</p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <p>We keep your account data while your account is open. Order and payment records are kept as long as the law requires for accounting and tax purposes (generally 10 years under ZATCA rules). Identity verification records are kept while your account is open. Contact messages and security logs are deleted when no longer needed.</p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>Under the PDPL you have the right to be informed, to access your data and get a copy of it, to have it corrected, to have it destroyed when it&apos;s no longer needed, and to withdraw consent where we rely on it.</p>
        <p>You can update most details in your account. For anything else, <Link href="/contact">contact us</Link> or email {email}. We reply within 30 days. If you&apos;re not satisfied, you can complain to SDAIA.</p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security and breaches",
    body: (
      <p>Passwords are hashed, national IDs are never stored in clear, connections are encrypted, and access to personal data is limited to people who need it. If a breach affects your data, we will notify SDAIA within 72 hours and tell you when it may harm you, as the law requires.</p>
    ),
  },
];

const AR: ContentSection[] = [
  {
    id: "controller",
    title: "من نحن",
    body: (
      <p>{SITE.legalName} هي الجهة المتحكمة في البيانات الشخصية التي تتم معالجتها على منصة {SITE.name}. توضّح هذه السياسة كيفية تعاملنا معها وفقاً لنظام حماية البيانات الشخصية الصادر بالمرسوم الملكي رقم (م/19) لعام 1443هـ ولوائحه التنفيذية، تحت إشراف الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا). للاستفسارات: {email}.</p>
    ),
  },
  {
    id: "collect",
    title: "البيانات التي نجمعها",
    body: (
      <ul>
        <li><strong>بيانات الحساب:</strong> اسمك وبريدك الإلكتروني ورقم جوالك ولغتك المفضلة وكلمة مرور مشفّرة بشكل آمن (لا نطّلع على كلمة المرور نفسها ولا نحفظها).</li>
        <li><strong>الهوية (نفاذ):</strong> عند التوثيق عبر نفاذ نستلم اسمك الموثّق بالعربية والإنجليزية. لا نحفظ رقم الهوية الوطنية أو الإقامة، بل نحفظ بصمة مشفّرة أحادية الاتجاه (لمنع ربط الهوية نفسها بحسابين) وآخر أربعة أرقام فقط.</li>
        <li><strong>بيانات الطلب:</strong> المنتجات التي تشتريها وعنوان الشحن ورقم الجوال وحالة الدفع.</li>
        <li><strong>الدفع:</strong> تتولى ميسر معالجة مدفوعات البطاقات، ولا نستلم إلا مرجع الدفع وحالته وطريقته (مثل مدى) والمبلغ، ولا نستلم رقم بطاقتك أو رمز الأمان أبداً.</li>
        <li><strong>ما تنشره:</strong> تقييمات المنتجات والرسائل التي ترسلها عبر نموذج التواصل.</li>
        <li><strong>البائعون:</strong> اسم المتجر ووصفه وشعاره وقوائم المنتجات.</li>
        <li><strong>بيانات الأمان:</strong> عناوين IP عند تسجيل الدخول والعمليات الحساسة، للحماية من الاحتيال وإساءة الاستخدام.</li>
      </ul>
    ),
  },
  {
    id: "use",
    title: "أغراض الاستخدام",
    body: (
      <ul>
        <li><strong>تنفيذ العقد معك:</strong> إدارة حسابك ومعالجة الطلبات والمدفوعات وتمكين البائعين من الشحن إليك.</li>
        <li><strong>الالتزامات النظامية:</strong> التحقق من هوية البائعين، وحفظ السجلات المحاسبية والضريبية، والاستجابة للطلبات النظامية من الجهات المختصة.</li>
        <li><strong>المصلحة المشروعة:</strong> الحفاظ على أمان المنصة باكتشاف الاحتيال وإساءة الاستخدام ومحاولات اختراق الحسابات.</li>
        <li>إرسال الرسائل الضرورية (تحديثات الطلبات، إعادة تعيين كلمة المرور، إشعارات الحساب) بلغتك المختارة. لا نرسل رسائل تسويقية.</li>
      </ul>
    ),
  },
  {
    id: "sharing",
    title: "مع من نشارك بياناتك",
    body: (
      <>
        <p><strong>البائعون</strong> يرون الاسم وعنوان الشحن ورقم الجوال ومنتجات الطلبات التي عليهم شحنها فقط، ولا شيء غير ذلك.</p>
        <p><strong>مقدمو الخدمات</strong> يعالجون البيانات نيابةً عنا وبالقدر اللازم فقط: ميسر (المدفوعات)، ومركز المعلومات الوطني عبر نفاذ (التحقق من الهوية)، ومزودو الاستضافة والبريد الإلكتروني.</p>
        <p>تُظهر التقييمات اسمك الأول والحرف الأول من اسم العائلة فقط. لا نبيع بياناتك الشخصية أبداً.</p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "مكان حفظ بياناتك",
    body: (
      <p>نحرص على حفظ البيانات الشخصية داخل المملكة. وإذا عالج أي مزود خدمة بيانات خارج المملكة، فلا يتم ذلك إلا وفق ما يسمح به النظام ولائحة نقل البيانات الشخصية إلى خارج المملكة مع ضمانات مناسبة.</p>
    ),
  },
  {
    id: "storage",
    title: "ملفات تعريف الارتباط والتخزين المحلي",
    body: (
      <p>لا نستخدم ملفات تعريف ارتباط إعلانية أو للتتبع. نضع ملفات تعريف ارتباط لحفظ اختيارك للغة والعملة فقط، ويحفظ متصفحك محلياً جلسة الدخول ونمط العرض (فاتح/داكن) والمنتجات التي شاهدتها مؤخراً. لا يُرسل إلينا إلا الجلسة لتسجيل دخولك.</p>
    ),
  },
  {
    id: "retention",
    title: "مدة الاحتفاظ",
    body: (
      <p>نحتفظ ببيانات حسابك طالما بقي مفتوحاً. تُحفظ سجلات الطلبات والمدفوعات المدة التي تتطلبها الأنظمة المحاسبية والضريبية (عشر سنوات عموماً وفق أنظمة هيئة الزكاة والضريبة والجمارك). تُحفظ سجلات التحقق من الهوية طالما بقي الحساب مفتوحاً، وتُحذف رسائل التواصل وسجلات الأمان عند انتهاء الحاجة إليها.</p>
    ),
  },
  {
    id: "rights",
    title: "حقوقك",
    body: (
      <>
        <p>يمنحك النظام الحق في العلم، والوصول إلى بياناتك والحصول على نسخة منها، وتصحيحها، وإتلافها عند انتهاء الحاجة إليها، والرجوع عن الموافقة متى كانت هي أساس المعالجة.</p>
        <p>يمكنك تحديث معظم بياناتك من حسابك. ولأي طلب آخر <Link href="/contact">تواصل معنا</Link> أو راسلنا على {email}. نرد خلال 30 يوماً، وإن لم تكن راضياً يمكنك تقديم شكوى إلى سدايا.</p>
      </>
    ),
  },
  {
    id: "security",
    title: "الأمان والتسريبات",
    body: (
      <p>كلمات المرور مشفّرة، وأرقام الهوية لا تُحفظ كنص صريح، والاتصالات مشفّرة، والوصول إلى البيانات الشخصية مقصور على من يحتاجه. وفي حال وقوع تسريب يؤثر على بياناتك، سنبلغ سدايا خلال 72 ساعة ونبلغك إذا كان قد يلحق بك ضرراً، وفقاً لما يقتضيه النظام.</p>
    ),
  },
];

export default async function PrivacyPage() {
  const { t, locale } = await getI18n();
  return (
    <ContentPage
      eyebrow={t("Privacy policy")}
      title={t("Privacy policy")}
      description={t("How {name} collects, uses and protects your personal data.", { name: SITE.name })}
      updated={SITE.legalUpdated}
      sections={locale === "ar" ? AR : EN}
    />
  );
}
