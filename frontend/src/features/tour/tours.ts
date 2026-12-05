/**
 * Page tours for the seller centre and the admin console. Each step points
 * at an element (a CSS selector, usually a data-tour attribute) or, with no
 * target, shows in the middle of the screen. Steps whose element isn't on
 * the page right now (an empty list, a phone layout) are skipped.
 *
 * The text is written here in both languages rather than in the shared
 * dictionary: it's long-form help, only ever read inside a tour.
 */

export interface TourStep {
  target?: string | string[];
  title: { en: string; ar: string };
  body: { en: string; ar: string };
}

export interface Tour {
  id: string;
  /** Route pattern; ":id" matches one path segment. */
  path: string;
  steps: TourStep[];
}

const HEADER = '[data-tour="page-header"]';
const ACTIONS = '[data-tour="page-actions"]';
const SIDEBAR = '[data-tour="sidebar"]';
const HELP = '[data-tour="help"]';
const LIST = '[data-tour="list"]';
const FILTERS = '[data-tour="filters"]';
const FIRST_ROW = `${LIST} tbody tr:first-child`;
const tag = (name: string) => `[data-tour="${name}"]`;

const helpStep: TourStep = {
  target: HELP,
  title: { en: "Replay this tour anytime", ar: "أعد الجولة في أي وقت" },
  body: {
    en: "Every page has its own short tour. Tap the ? button to see it again.",
    ar: "لكل صفحة جولة قصيرة خاصة بها. اضغط زر ؟ لمشاهدتها مرة أخرى.",
  },
};

const settingsSteps = (who: "seller" | "admin"): TourStep[] => [
  {
    target: tag("prefs"),
    title: { en: "Language and currency", ar: "اللغة والعملة" },
    body: {
      en: "Switch between English and Arabic and pick a display currency. Your emails follow the language you choose.",
      ar: "بدّل بين العربية والإنجليزية واختر عملة العرض. تصلك الرسائل بنفس اللغة التي تختارها.",
    },
  },
  {
    target: tag("password"),
    title: { en: "Change your password", ar: "غيّر كلمة المرور" },
    body: {
      en: who === "admin"
        ? "Admins hold the keys to every account. Use a long, unique password and change it if you think it was shared."
        : "Enter your current password and a new one. Every other device is signed out.",
      ar: who === "admin"
        ? "المشرف يملك صلاحيات على كل الحسابات. استخدم كلمة مرور طويلة وفريدة وغيّرها إن شككت أنها تسرّبت."
        : "أدخل كلمة المرور الحالية ثم الجديدة. يتم تسجيل الخروج من كل الأجهزة الأخرى.",
    },
  },
  helpStep,
];

export const TOURS: Tour[] = [
  // ── Seller centre ──────────────────────────────────────────────────────
  {
    id: "seller-dashboard",
    path: "/supplier",
    steps: [
      {
        title: { en: "Welcome to your Seller centre", ar: "مرحبًا بك في مركز البائع" },
        body: {
          en: "This quick tour shows where everything is. It takes under a minute, and every page has its own.",
          ar: "هذه جولة سريعة توضح مكان كل شيء. تستغرق أقل من دقيقة، ولكل صفحة جولتها الخاصة.",
        },
      },
      {
        target: SIDEBAR,
        title: { en: "Your menu", ar: "القائمة" },
        body: {
          en: "Products, orders, payouts and your store profile are all here. On a phone, open it from the ☰ button.",
          ar: "المنتجات والطلبات والمدفوعات وملف المتجر كلها هنا. على الجوال افتحها من زر ☰.",
        },
      },
      {
        target: ACTIONS,
        title: { en: "Add a product", ar: "أضف منتجًا" },
        body: { en: "Start here to list something new. It goes live in the shop as soon as you save.", ar: "ابدأ من هنا لعرض منتج جديد. يظهر في المتجر فور الحفظ." },
      },
      {
        target: tag("stats"),
        title: { en: "Your numbers at a glance", ar: "أرقامك في لمحة" },
        body: {
          en: "Products, orders, what's waiting to ship and your sales. Tap a card to open that list.",
          ar: "المنتجات والطلبات وما ينتظر الشحن ومبيعاتك. اضغط على أي بطاقة لفتح القائمة.",
        },
      },
      {
        target: tag("earnings"),
        title: { en: "What you actually earn", ar: "ما تكسبه فعليًا" },
        body: {
          en: "Your sales minus the 10% platform commission. Delivered orders are earned; the rest is still on its way.",
          ar: "مبيعاتك بعد خصم عمولة المنصة 10%. الطلبات المسلّمة مكتسبة، والباقي ما زال في الطريق.",
        },
      },
      {
        target: tag("recent-orders"),
        title: { en: "Latest orders", ar: "أحدث الطلبات" },
        body: { en: "New orders land here first. Open one to prepare and ship it.", ar: "تظهر الطلبات الجديدة هنا أولًا. افتح أي طلب لتجهيزه وشحنه." },
      },
      helpStep,
    ],
  },
  {
    id: "seller-products",
    path: "/supplier/products",
    steps: [
      {
        target: HEADER,
        title: { en: "Your catalogue", ar: "كتالوج منتجاتك" },
        body: { en: "Every product you sell, with its price, stock and whether buyers can see it.", ar: "كل منتج تبيعه مع سعره ومخزونه وهل يراه المشترون." },
      },
      {
        target: ACTIONS,
        title: { en: "New product", ar: "منتج جديد" },
        body: { en: "Add another product with photos, price and stock.", ar: "أضف منتجًا آخر بالصور والسعر والمخزون." },
      },
      {
        target: LIST,
        title: { en: "Status at a glance", ar: "الحالة في لمحة" },
        body: {
          en: "Live means buyers can order it. Delisted is hidden by you; Flagged was hidden by an admin, with the reason shown.",
          ar: "«معروض» يعني أن المشترين يستطيعون طلبه. «مخفي» أخفيته أنت، و«مُبلّغ عنه» أخفاه المشرف مع ذكر السبب.",
        },
      },
      {
        target: [`${FIRST_ROW} td:last-child button`, FIRST_ROW],
        title: { en: "Edit, hide or delete", ar: "عدّل أو أخفِ أو احذف" },
        body: {
          en: "Use this menu on any row. Deleting a product that was ordered before only hides it, so past orders keep their details.",
          ar: "استخدم هذه القائمة في أي صف. حذف منتج طُلب سابقًا يخفيه فقط، لتبقى تفاصيل الطلبات السابقة.",
        },
      },
      helpStep,
    ],
  },
  {
    id: "seller-product-new",
    path: "/supplier/products/new",
    steps: [
      {
        target: "#f-name",
        title: { en: "Name it clearly", ar: "اختر اسمًا واضحًا" },
        body: { en: "Buyers search by name, so include the brand and model.", ar: "يبحث المشترون بالاسم، فاذكر العلامة التجارية والموديل." },
      },
      {
        target: "#f-description",
        title: { en: "Describe it", ar: "اكتب الوصف" },
        body: { en: "Size, material, what's in the box. At least 10 characters.", ar: "المقاس والخامة ومحتويات العلبة. 10 أحرف على الأقل." },
      },
      {
        target: "#f-categoryId",
        title: { en: "Pick a category", ar: "اختر التصنيف" },
        body: { en: "This is where buyers find it when they browse.", ar: "هنا يجده المشترون عند التصفح." },
      },
      {
        target: "#f-price",
        title: { en: "Price includes VAT", ar: "السعر شامل الضريبة" },
        body: {
          en: "Enter the price the buyer pays, with 15% VAT included. The 10% commission is taken from this when you're paid.",
          ar: "أدخل السعر الذي يدفعه المشتري شاملًا ضريبة 15%. تُخصم عمولة 10% منه عند الدفع لك.",
        },
      },
      {
        target: "#f-stock",
        title: { en: "Stock", ar: "المخزون" },
        body: {
          en: "How many you can send. It goes down with each order and back up if one is cancelled. At 0 the product shows as sold out.",
          ar: "عدد القطع المتوفرة. ينقص مع كل طلب ويعود عند الإلغاء. عند الصفر يظهر المنتج «نفد».",
        },
      },
      {
        target: tag("images"),
        title: { en: "Photos", ar: "الصور" },
        body: { en: "Add up to 5. The first one is the cover. They're resized for you.", ar: "أضف حتى 5 صور. الأولى هي الغلاف، ويتم ضبط حجمها تلقائيًا." },
      },
      {
        target: tag("submit"),
        title: { en: "Create it", ar: "أنشئ المنتج" },
        body: { en: "It's listed in the shop straight away. You can edit or hide it later.", ar: "يُعرض في المتجر فورًا، ويمكنك تعديله أو إخفاؤه لاحقًا." },
      },
    ],
  },
  {
    id: "seller-product-edit",
    path: "/supplier/products/:id/edit",
    steps: [
      {
        target: tag("listed"),
        title: { en: "Show or hide it", ar: "أظهره أو أخفِه" },
        body: { en: "Turn this off to take the product out of the shop without deleting it.", ar: "أوقف هذا الخيار لإخراج المنتج من المتجر دون حذفه." },
      },
      {
        target: "#f-price",
        title: { en: "Change price or stock", ar: "غيّر السعر أو المخزون" },
        body: { en: "New prices apply to new orders only. Orders already placed keep their price.", ar: "الأسعار الجديدة تسري على الطلبات الجديدة فقط، والطلبات السابقة تحتفظ بسعرها." },
      },
      {
        target: tag("save"),
        title: { en: "Save", ar: "احفظ" },
        body: { en: "Saves the details above. Photos below save on their own.", ar: "يحفظ التفاصيل أعلاه. الصور في الأسفل تُحفظ بشكل منفصل." },
      },
      {
        target: tag("images"),
        title: { en: "Manage photos", ar: "إدارة الصور" },
        body: { en: "Remove a photo or upload more. A product always keeps at least one.", ar: "احذف صورة أو ارفع المزيد. يجب أن يبقى للمنتج صورة واحدة على الأقل." },
      },
      {
        target: ACTIONS,
        title: { en: "See it as buyers do", ar: "شاهده كما يراه المشتري" },
        body: { en: "Opens the product page in the shop in a new tab.", ar: "يفتح صفحة المنتج في المتجر في تبويب جديد." },
      },
    ],
  },
  {
    id: "seller-orders",
    path: "/supplier/orders",
    steps: [
      {
        target: HEADER,
        title: { en: "Your orders", ar: "طلباتك" },
        body: {
          en: "When a buyer orders from several stores, each store gets its own part with its own number. You only see your part.",
          ar: "عندما يطلب المشتري من عدة متاجر، يحصل كل متجر على جزئه برقم خاص. أنت ترى جزءك فقط.",
        },
      },
      {
        target: ACTIONS,
        title: { en: "Filter by status", ar: "فرز حسب الحالة" },
        body: { en: "Pick Paid to see what's waiting for you to ship.", ar: "اختر «مدفوع» لترى ما ينتظر منك الشحن." },
      },
      {
        target: LIST,
        title: { en: "Sale and what you receive", ar: "البيع وما تستلمه" },
        body: {
          en: "Each row shows the sale and what you receive after the 10% commission. Open a row to handle it.",
          ar: "كل صف يعرض قيمة البيع وما تستلمه بعد عمولة 10%. افتح الصف للتعامل معه.",
        },
      },
      helpStep,
    ],
  },
  {
    id: "seller-order",
    path: "/supplier/orders/:id",
    steps: [
      {
        target: tag("ship-card"),
        title: { en: "Ready to ship", ar: "جاهز للشحن" },
        body: { en: "The buyer has paid. Pack your items and send them.", ar: "دفع المشتري. جهّز منتجاتك وأرسلها." },
      },
      {
        target: tag("start-preparing"),
        title: { en: "Start preparing", ar: "ابدأ التجهيز" },
        body: {
          en: "Optional: tells the buyer you're packing. After this, the buyer can no longer cancel your part.",
          ar: "اختياري: يُعلم المشتري بأنك تجهّز الطلب. بعدها لا يستطيع المشتري إلغاء جزئك.",
        },
      },
      {
        target: "#tracking",
        title: { en: "Tracking number", ar: "رقم التتبع" },
        body: { en: "Paste the courier's tracking number so the buyer can follow the parcel.", ar: "الصق رقم تتبع شركة الشحن ليتابع المشتري الشحنة." },
      },
      {
        target: tag("mark-shipped"),
        title: { en: "Mark as shipped", ar: "حدّد كمشحون" },
        body: { en: "The buyer gets an email. Once they confirm delivery, the sale counts toward your payout.", ar: "يصل للمشتري بريد. بعد تأكيده الاستلام، يُحتسب البيع ضمن مدفوعاتك." },
      },
      {
        target: tag("parcel"),
        title: { en: "Your part of the order", ar: "جزؤك من الطلب" },
        body: { en: "Your items, their status, and the breakdown below.", ar: "منتجاتك وحالتها والتفاصيل المالية في الأسفل." },
      },
      {
        target: tag("commission"),
        title: { en: "Commission breakdown", ar: "تفاصيل العمولة" },
        body: { en: "The sale, the 10% platform commission, and what you receive.", ar: "قيمة البيع وعمولة المنصة 10% وما تستلمه." },
      },
      {
        target: tag("cancel-part"),
        title: { en: "Can't send it?", ar: "لا تستطيع الإرسال؟" },
        body: {
          en: "Cancel only your part with a reason. The buyer is refunded for your items and the stock comes back. Their other stores carry on.",
          ar: "ألغِ جزءك فقط مع ذكر السبب. يُعاد للمشتري ثمن منتجاتك ويعود المخزون، وتستمر المتاجر الأخرى.",
        },
      },
      {
        target: tag("ship-to"),
        title: { en: "Where to send it", ar: "عنوان الشحن" },
        body: { en: "The buyer's name, phone and National Address.", ar: "اسم المشتري وجواله والعنوان الوطني." },
      },
      {
        target: tag("history"),
        title: { en: "History", ar: "السجل" },
        body: { en: "Every status change, who made it, and when.", ar: "كل تغيير في الحالة، ومن قام به، ومتى." },
      },
    ],
  },
  {
    id: "seller-payouts",
    path: "/supplier/payouts",
    steps: [
      {
        target: HEADER,
        title: { en: "How you get paid", ar: "كيف تستلم أموالك" },
        body: {
          en: "Buyers pay the marketplace. After an order is delivered and the return window has passed, the marketplace transfers your share to your bank.",
          ar: "يدفع المشترون للمنصة. بعد تسليم الطلب وانتهاء فترة الإرجاع، تحوّل المنصة حصتك إلى حسابك البنكي.",
        },
      },
      {
        target: tag("payouts-bank"),
        title: { en: "Add your IBAN first", ar: "أضف الآيبان أولًا" },
        body: { en: "Without a bank account the marketplace can't pay you. Add it on your store profile.", ar: "بدون حساب بنكي لا يمكن للمنصة الدفع لك. أضفه في ملف المتجر." },
      },
      {
        target: tag("payouts-balance"),
        title: { en: "Your balance", ar: "رصيدك" },
        body: {
          en: "Ready: can be paid now. Return window: delivered, waiting a few days in case of a return. Paid out: already in your bank.",
          ar: "جاهز: يمكن دفعه الآن. فترة الإرجاع: تم التسليم وينتظر بضعة أيام تحسبًا لإرجاع. مدفوع: وصل إلى حسابك.",
        },
      },
      {
        target: tag("payouts-upcoming"),
        title: { en: "Coming up", ar: "القادم" },
        body: {
          en: "Each delivered order with its sale, commission and your share. A refund after a payout is taken from the next one.",
          ar: "كل طلب مسلَّم مع قيمة البيع والعمولة وحصتك. أي استرداد بعد الدفع يُخصم من الدفعة التالية.",
        },
      },
      {
        target: tag("payouts-history"),
        title: { en: "Payout history", ar: "سجل المدفوعات" },
        body: { en: "Every transfer with its bank reference. Open one to see which orders it covered.", ar: "كل تحويل مع مرجعه البنكي. افتحه لترى الطلبات التي يشملها." },
      },
      helpStep,
    ],
  },
  {
    id: "seller-store",
    path: "/supplier/store",
    steps: [
      {
        target: tag("store-profile"),
        title: { en: "Your storefront", ar: "واجهة متجرك" },
        body: { en: "The logo, name and description buyers see on your store page.", ar: "الشعار والاسم والوصف الذي يراه المشترون في صفحة متجرك." },
      },
      {
        target: "#f-storeName",
        title: { en: "Store name", ar: "اسم المتجر" },
        body: { en: "Shown on every product you sell.", ar: "يظهر على كل منتج تبيعه." },
      },
      {
        target: tag("store-bank"),
        title: { en: "Where your money goes", ar: "أين تذهب أموالك" },
        body: {
          en: "Add your Saudi IBAN (SA + 22 digits). It's checked as you type, and only admins see it to make the transfer.",
          ar: "أضف الآيبان السعودي (SA + 22 رقمًا). يتم التحقق منه أثناء الكتابة، ولا يراه إلا المشرف لإجراء التحويل.",
        },
      },
      {
        target: tag("store-save"),
        title: { en: "Save", ar: "احفظ" },
        body: { en: "Saves everything on this page, the logo included.", ar: "يحفظ كل ما في هذه الصفحة بما فيه الشعار." },
      },
      {
        target: ACTIONS,
        title: { en: "View your store", ar: "شاهد متجرك" },
        body: { en: "Opens your public store page.", ar: "يفتح صفحة متجرك العامة." },
      },
    ],
  },
  {
    id: "seller-verification",
    path: "/supplier/verification",
    steps: [
      {
        target: tag("identity"),
        title: { en: "Verify with Nafath", ar: "التحقق عبر نفاذ" },
        body: {
          en: "Enter your National ID or Iqama, then approve the request in the Nafath app by picking the number shown here.",
          ar: "أدخل رقم الهوية أو الإقامة، ثم وافق على الطلب في تطبيق نفاذ باختيار الرقم الظاهر هنا.",
        },
      },
      {
        target: tag("why-verify"),
        title: { en: "Why it's needed", ar: "لماذا هو مطلوب" },
        body: {
          en: "Sellers must be verified to list products and receive orders. We keep only a protected fingerprint of your ID.",
          ar: "يجب توثيق البائع ليعرض المنتجات ويستقبل الطلبات. نحتفظ فقط ببصمة محمية لرقم هويتك.",
        },
      },
    ],
  },
  { id: "seller-settings", path: "/supplier/settings", steps: settingsSteps("seller") },

  // ── Admin console ──────────────────────────────────────────────────────
  {
    id: "admin-dashboard",
    path: "/admin",
    steps: [
      {
        title: { en: "Welcome to the Admin console", ar: "مرحبًا بك في لوحة الإدارة" },
        body: {
          en: "You run the whole marketplace from here. This tour shows the main parts; every page has its own short tour.",
          ar: "من هنا تدير المنصة بالكامل. توضح هذه الجولة الأجزاء الرئيسية، ولكل صفحة جولتها القصيرة.",
        },
      },
      {
        target: SIDEBAR,
        title: { en: "Everything in one menu", ar: "كل شيء في قائمة واحدة" },
        body: {
          en: "Orders, products, categories and reviews; seller payouts and ZATCA e-invoices; users, messages and the audit log.",
          ar: "الطلبات والمنتجات والتصنيفات والتقييمات، ومدفوعات البائعين والفواتير الإلكترونية، والمستخدمون والرسائل وسجل التدقيق.",
        },
      },
      {
        target: tag("stats"),
        title: { en: "Key numbers", ar: "الأرقام الرئيسية" },
        body: {
          en: "Revenue, the platform's commission, orders, users and products. Tap a card to open the list behind it.",
          ar: "الإيرادات وعمولة المنصة والطلبات والمستخدمون والمنتجات. اضغط على البطاقة لفتح القائمة.",
        },
      },
      {
        target: tag("revenue-chart"),
        title: { en: "Revenue trend", ar: "اتجاه الإيرادات" },
        body: { en: "Paid sales per day for the last 30 days. Hover a bar for the exact amount.", ar: "المبيعات المدفوعة يوميًا لآخر 30 يومًا. مرّر على العمود لرؤية المبلغ." },
      },
      {
        target: tag("status-chart"),
        title: { en: "Where orders are", ar: "أين وصلت الطلبات" },
        body: { en: "How many orders are pending, paid, shipped, delivered or cancelled.", ar: "عدد الطلبات المعلّقة والمدفوعة والمشحونة والمسلّمة والملغاة." },
      },
      {
        target: tag("top-sellers"),
        title: { en: "Top sellers", ar: "أفضل البائعين" },
        body: { en: "The stores selling the most.", ar: "المتاجر الأكثر مبيعًا." },
      },
      helpStep,
    ],
  },
  {
    id: "admin-orders",
    path: "/admin/orders",
    steps: [
      {
        target: FILTERS,
        title: { en: "Find an order", ar: "ابحث عن طلب" },
        body: { en: "Search by order number or buyer email, and filter by status.", ar: "ابحث برقم الطلب أو بريد المشتري، وصفِّ حسب الحالة." },
      },
      {
        target: LIST,
        title: { en: "Every order", ar: "كل الطلبات" },
        body: {
          en: "The store count shows when an order was split across several sellers. Open one to change its status or refund it.",
          ar: "عدد المتاجر يوضح إن كان الطلب مقسمًا بين عدة بائعين. افتح الطلب لتغيير حالته أو استرداده.",
        },
      },
      helpStep,
    ],
  },
  {
    id: "admin-order",
    path: "/admin/orders/:id",
    steps: [
      {
        target: tag("whole-order"),
        title: { en: "Change the whole order", ar: "غيّر الطلب كاملًا" },
        body: {
          en: "Moves every store's part at once. Only moves that every open store can make are offered. Add a note and it's emailed to the buyer.",
          ar: "ينقل أجزاء كل المتاجر معًا. تظهر فقط الحالات التي يمكن لكل المتاجر المفتوحة الانتقال إليها. الملاحظة تُرسل للمشتري بالبريد.",
        },
      },
      {
        target: tag("stores"),
        title: { en: "Each store separately", ar: "كل متجر على حدة" },
        body: { en: "A multi-store order has one part per seller. Each moves, ships and refunds on its own.", ar: "الطلب متعدد المتاجر له جزء لكل بائع. كل جزء يتحرك ويُشحن ويُسترد بشكل مستقل." },
      },
      {
        target: tag("parcel-actions"),
        title: { en: "Store actions", ar: "إجراءات المتجر" },
        body: {
          en: "Move one store's part, or refund just that part. The buyer gets that amount back and a ZATCA credit note is issued.",
          ar: "انقل جزء متجر واحد أو استرد هذا الجزء فقط. يستعيد المشتري المبلغ وتصدر إشعار دائن وفق زاتكا.",
        },
      },
      {
        target: tag("commission"),
        title: { en: "Commission", ar: "العمولة" },
        body: { en: "The platform's 10% and what the seller will be paid for this part.", ar: "عمولة المنصة 10% وما سيُدفع للبائع عن هذا الجزء." },
      },
      {
        target: tag("payments"),
        title: { en: "Payments", ar: "المدفوعات" },
        body: { en: "Every card attempt, its result and any refund.", ar: "كل محاولة دفع بالبطاقة ونتيجتها وأي استرداد." },
      },
      {
        target: tag("history"),
        title: { en: "History", ar: "السجل" },
        body: { en: "Who changed what, and when, for the order and each store.", ar: "من غيّر ماذا ومتى، للطلب ولكل متجر." },
      },
    ],
  },
  {
    id: "admin-products",
    path: "/admin/products",
    steps: [
      {
        target: FILTERS,
        title: { en: "Search and moderate", ar: "ابحث وراجع" },
        body: { en: "Find a product or store, or show only flagged listings.", ar: "ابحث عن منتج أو متجر، أو اعرض المنتجات المُبلّغ عنها فقط." },
      },
      {
        target: LIST,
        title: { en: "Every listing", ar: "كل المنتجات" },
        body: { en: "Each product with its seller, price, stock and status.", ar: "كل منتج مع بائعه وسعره ومخزونه وحالته." },
      },
      {
        target: [`${FIRST_ROW} td:last-child button`, FIRST_ROW],
        title: { en: "Flag or remove", ar: "أبلِغ أو احذف" },
        body: {
          en: "Flag hides a listing from the shop and every cart until you clear it; the seller sees your reason. Remove deletes it for good.",
          ar: "الإبلاغ يخفي المنتج من المتجر وكل السلال حتى تلغيه، ويرى البائع السبب. الحذف يزيله نهائيًا.",
        },
      },
    ],
  },
  {
    id: "admin-categories",
    path: "/admin/categories",
    steps: [
      {
        target: tag("category-form"),
        title: { en: "Add a category", ar: "أضف تصنيفًا" },
        body: { en: "Give it a name and, to nest it, a parent. The web address is made for you.", ar: "اكتب الاسم، واختر تصنيفًا أعلى إن أردت جعله فرعيًا. يُنشأ الرابط تلقائيًا." },
      },
      {
        target: LIST,
        title: { en: "The category tree", ar: "شجرة التصنيفات" },
        body: { en: "Rename or delete here. Only empty categories can be deleted.", ar: "أعد التسمية أو احذف من هنا. لا يمكن حذف إلا التصنيفات الفارغة." },
      },
    ],
  },
  {
    id: "admin-reviews",
    path: "/admin/reviews",
    steps: [
      {
        target: FILTERS,
        title: { en: "Find reviews", ar: "ابحث في التقييمات" },
        body: { en: "Search, or show only hidden or visible ones.", ar: "ابحث، أو اعرض المخفية أو الظاهرة فقط." },
      },
      {
        target: tag("list-item"),
        title: { en: "Hide or restore", ar: "أخفِ أو أعِد" },
        body: {
          en: "Hide reviews that are abusive, off-topic or share personal data. Hidden reviews stop counting toward the rating.",
          ar: "أخفِ التقييمات المسيئة أو الخارجة عن الموضوع أو التي تكشف بيانات شخصية. التقييم المخفي لا يُحتسب في المعدل.",
        },
      },
    ],
  },
  {
    id: "admin-users",
    path: "/admin/users",
    steps: [
      {
        target: FILTERS,
        title: { en: "Find people", ar: "ابحث عن المستخدمين" },
        body: { en: "Search by name, email or store, and filter by role or status.", ar: "ابحث بالاسم أو البريد أو المتجر، وصفِّ حسب الدور أو الحالة." },
      },
      {
        target: LIST,
        title: { en: "Every account", ar: "كل الحسابات" },
        body: { en: "Buyers, sellers and admins, with their verification status.", ar: "المشترون والبائعون والمشرفون مع حالة التوثيق." },
      },
      {
        target: [`${FIRST_ROW} td:last-child button`, FIRST_ROW],
        title: { en: "Suspend or reinstate", ar: "أوقف أو أعِد التفعيل" },
        body: {
          en: "Suspending signs the person out everywhere and blocks them. A suspended seller's products leave the shop.",
          ar: "الإيقاف يسجّل خروج الشخص من كل الأجهزة ويمنعه. منتجات البائع الموقوف تختفي من المتجر.",
        },
      },
    ],
  },
  {
    id: "admin-messages",
    path: "/admin/messages",
    steps: [
      {
        target: ACTIONS,
        title: { en: "Contact messages", ar: "رسائل التواصل" },
        body: { en: "Messages from the Contact page. This shows how many are still open.", ar: "الرسائل الواردة من صفحة التواصل. يظهر هنا عدد الرسائل المفتوحة." },
      },
      {
        target: tag("list-item"),
        title: { en: "Reply and resolve", ar: "ردّ وأغلق" },
        body: { en: "Reply opens your email app. Mark it resolved once it's handled.", ar: "زر الرد يفتح تطبيق البريد. حدّد الرسالة كمحلولة بعد معالجتها." },
      },
    ],
  },
  {
    id: "admin-audit",
    path: "/admin/audit-logs",
    steps: [
      {
        target: FILTERS,
        title: { en: "Filter the log", ar: "صفِّ السجل" },
        body: { en: "By action, by what was changed, and by date.", ar: "حسب الإجراء، وما تم تغييره، والتاريخ." },
      },
      {
        target: LIST,
        title: { en: "Who did what", ar: "من فعل ماذا" },
        body: {
          en: "Every sensitive action, including payouts and refunds, with who did it and from which IP. Open a row for the details.",
          ar: "كل إجراء حساس، بما فيه المدفوعات والاستردادات، مع من قام به ومن أي IP. افتح الصف للتفاصيل.",
        },
      },
    ],
  },
  { id: "admin-settings", path: "/admin/settings", steps: settingsSteps("admin") },
  {
    id: "admin-payouts",
    path: "/admin/payouts",
    steps: [
      {
        target: HEADER,
        title: { en: "Paying sellers", ar: "الدفع للبائعين" },
        body: {
          en: "Buyers pay the marketplace. You transfer each seller's share once their orders are delivered and the return window has passed.",
          ar: "يدفع المشترون للمنصة، وأنت تحوّل حصة كل بائع بعد تسليم طلباته وانتهاء فترة الإرجاع.",
        },
      },
      {
        target: tag("admin-payouts-totals"),
        title: { en: "Totals", ar: "الإجماليات" },
        body: { en: "Owed now, still in the return window, and paid out so far.", ar: "المستحق الآن، وما زال في فترة الإرجاع، وما تم دفعه." },
      },
      {
        target: tag("admin-payouts-balances"),
        title: { en: "Balance per seller", ar: "رصيد كل بائع" },
        body: {
          en: "After the 10% commission and minus refunds of orders already paid out. The seller's IBAN is shown here.",
          ar: "بعد عمولة 10% وخصم استردادات الطلبات المدفوعة سابقًا. يظهر هنا آيبان البائع.",
        },
      },
      {
        target: tag("admin-payouts-pay"),
        title: { en: "Pay", ar: "ادفع" },
        body: {
          en: "Send the bank transfer first, then press Pay and enter its reference. Those orders are marked paid out and the seller sees it.",
          ar: "حوّل المبلغ بنكيًا أولًا، ثم اضغط «ادفع» وأدخل مرجع التحويل. تُعلَّم الطلبات كمدفوعة ويراها البائع.",
        },
      },
      {
        target: tag("admin-payouts-history"),
        title: { en: "Payout history", ar: "سجل المدفوعات" },
        body: { en: "Every payout with who recorded it. Open one to see the orders it covered.", ar: "كل دفعة ومن سجّلها. افتحها لترى الطلبات التي تشملها." },
      },
    ],
  },
  {
    id: "admin-invoices",
    path: "/admin/invoices",
    steps: [
      {
        target: HEADER,
        title: { en: "ZATCA e-invoices", ar: "الفواتير الإلكترونية (زاتكا)" },
        body: {
          en: "A simplified tax invoice is issued automatically when an order is paid, and a credit note when a store's part is cancelled or refunded.",
          ar: "تصدر فاتورة ضريبية مبسطة تلقائيًا عند دفع الطلب، وإشعار دائن عند إلغاء أو استرداد جزء متجر.",
        },
      },
      {
        target: tag("admin-invoices-phase"),
        title: { en: "What's covered", ar: "ما الذي يشمله" },
        body: {
          en: "QR code, UUID, counter and hash chain are in place. Reporting to Fatoora needs the marketplace's CSID from ZATCA.",
          ar: "رمز QR والمعرّف الفريد والعدّاد وسلسلة التجزئة متوفرة. الربط مع فاتورة يحتاج شهادة CSID للمنصة من زاتكا.",
        },
      },
      {
        target: tag("admin-invoices-filters"),
        title: { en: "Find a document", ar: "ابحث عن مستند" },
        body: { en: "By invoice number, order number or buyer, and by type.", ar: "برقم الفاتورة أو رقم الطلب أو المشتري، وحسب النوع." },
      },
      {
        target: tag("admin-invoices-table"),
        title: { en: "Open one", ar: "افتح مستندًا" },
        body: { en: "See the invoice with its QR, print it or download its XML.", ar: "اعرض الفاتورة مع رمز QR، واطبعها أو نزّل ملف XML." },
      },
    ],
  },
  {
    id: "admin-invoice",
    path: "/admin/invoices/:id",
    steps: [
      {
        target: ".print-area",
        title: { en: "The tax invoice", ar: "الفاتورة الضريبية" },
        body: {
          en: "Seller and VAT number, each line with its VAT, the totals, and the QR code buyers can scan with the ZATCA app.",
          ar: "البائع والرقم الضريبي، وكل بند مع ضريبته، والإجماليات، ورمز QR الذي يمكن مسحه بتطبيق زاتكا.",
        },
      },
      {
        target: tag("admin-invoice-actions"),
        title: { en: "Print or export", ar: "اطبع أو صدّر" },
        body: { en: "Print or save it as a PDF, or download the UBL 2.1 XML.", ar: "اطبعها أو احفظها PDF، أو نزّل ملف XML بصيغة UBL 2.1." },
      },
    ],
  },
];

const toRegex = (path: string) => new RegExp(`^${path.replace(/:[a-z]+/gi, "[^/]+")}/?$`);
const COMPILED = TOURS.map((tour) => ({ tour, re: toRegex(tour.path) }));

/** The tour for this page, or the one with `id`. */
export const findTour = (pathname: string | null, id?: string): Tour | null => {
  if (id) return TOURS.find((t) => t.id === id) ?? null;
  if (!pathname) return null;
  return COMPILED.find((c) => c.re.test(pathname))?.tour ?? null;
};
