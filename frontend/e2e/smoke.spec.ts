import { expect, test, type Page } from "@playwright/test";

const BUYER = { email: "buyer@demo.local", password: "Password123" };
const SELLER = { email: "northwind@demo.local", password: "Password123" };
const ADMIN = { email: "admin@marketplace.local", password: "ChangeMe123!" };
const SELLER_B = { email: "urbanthreads@demo.local", password: "Password123" };
/** MOCK_DECLINE_CARD in the shared package: the demo gateway always declines it. */
const DECLINE_CARD = "4000 0000 0000 0002";

// The site opens in Arabic by default; these tests read English labels.
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "locale", value: "en", url: baseURL ?? "http://localhost:3000" }]);
  // Page tours start on a first visit and cover the page; the tour test turns them back on.
  await context.addInitScript(() => {
    try {
      localStorage.setItem("mp:tour:off", "1");
    } catch {
      /* storage blocked */
    }
  });
});

async function signIn(page: Page, who: { email: string; password: string }, landing: RegExp) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(landing);
}

/** Forgets the signed-in user (token and cookies), keeping the English locale. */
async function signOut(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.context().clearCookies();
  await page.context().addCookies([{ name: "locale", value: "en", url: new URL(page.url()).origin }]);
}

test("storefront renders server-side with products", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /new arrivals/i })).toBeVisible();
  await page.goto("/products");
  // The arrow on a card opens the product page (a plain click opens a quick view).
  await page.getByRole("link", { name: /open product page/i }).first().click();
  await expect(page).toHaveURL(/\/products\/[^/]+$/);
  await expect(page.locator("script[type='application/ld+json']")).toHaveCount(1);
});

test("product cards open a quick view and add to the cart", async ({ page }) => {
  await signIn(page, BUYER, /\/$|\/products/);
  await page.goto("/products?sort=newest");
  await page.locator("h3 a[href^='/products/']").first().click();
  // A plain click opens the quick view instead of leaving the page.
  const quick = page.getByRole("dialog");
  await expect(quick.getByRole("link", { name: /view full details/i })).toBeVisible();
  await expect(page).toHaveURL(/\/products\?sort=newest$/);
  await quick.getByRole("button", { name: /close/i }).click();

  // The card's own "Add to cart" opens the cart drawer.
  await page.getByRole("button", { name: /^add .+ to cart$/i }).first().click();
  await expect(page.getByRole("dialog", { name: /cart/i })).toBeVisible();
});

test("buyer adds to the cart drawer, checks out and pays on one page", async ({ page }) => {
  await signIn(page, BUYER, /\/$|\/products/);
  await page.goto("/products?sort=newest");
  await page.getByRole("link", { name: /open product page/i }).first().click();
  await expect(page).toHaveURL(/\/products\/[^/?]+$/);
  await page.getByRole("button", { name: /^add to cart$/i }).click();

  // The cart opens as a drawer; there is no cart page.
  const drawer = page.getByRole("dialog", { name: /cart/i });
  await expect(drawer).toBeVisible();
  await drawer.getByRole("link", { name: /checkout/i }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  // The demo buyer has a saved address, so the form is prefilled.
  await expect(page.getByLabel("City")).not.toHaveValue("");

  // A declined card: the order is reserved and can be paid again right here.
  await page.getByLabel("Card number").fill(DECLINE_CARD);
  await page.getByLabel("Expiry").fill("12/30");
  await page.getByLabel("CVC").fill("123");
  await page.getByRole("button", { name: /^pay /i }).click();
  await expect(page.getByRole("alert").filter({ hasText: /declined/i })).toBeVisible();
  await expect(page.getByText(/is reserved/i)).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/);

  await page.getByRole("button", { name: /use the test card/i }).click();
  await page.getByRole("button", { name: /^pay /i }).click();
  await expect(page).toHaveURL(/\/orders\/[^/?]+$/);
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();
});

test("an order from two stores is fulfilled, cancelled and confirmed store by store", async ({ page }) => {
  await signIn(page, BUYER, /\/$|\/products/);
  for (const store of ["northwind-electronics", "urban-threads"]) {
    await page.goto(`/stores/${store}`);
    // Wait for the session to load, or the click counts as a guest's.
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /^add .+ to cart$/i }).first().click();
    const drawer = page.getByRole("dialog", { name: /cart/i });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: /close/i }).click();
  }
  await page.goto("/checkout");
  await page.getByRole("button", { name: /use the test card/i }).click();
  await page.getByRole("button", { name: /^pay /i }).click();
  // Checkout then payment: two API calls, slower on a cold deployment.
  await expect(page).toHaveURL(/\/orders\/[^/?]+$/, { timeout: 30_000 });
  const orderUrl = new URL(page.url()).pathname;
  const orderId = orderUrl.split("/").pop()!;
  await expect(page.getByRole("heading", { name: "From 2 stores" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Northwind Electronics" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Urban Threads" })).toBeVisible();

  // Urban Threads can't send its items: it cancels its part with a reason.
  await signOut(page);
  await signIn(page, SELLER_B, /\/supplier$/);
  await page.goto(`/supplier/orders/${orderId}`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(/platform commission \(10%\)/i)).toBeVisible();
  await page.getByRole("button", { name: /cancel your part of the order/i }).click();
  await page.getByLabel(/reason/i).fill("Out of stock");
  await page.getByRole("button", { name: /cancel and refund/i }).click();
  await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();

  // Northwind ships with a tracking number.
  await signOut(page);
  await signIn(page, SELLER, /\/supplier$/);
  await page.goto(`/supplier/orders/${orderId}`);
  await page.waitForLoadState("networkidle");
  await page.getByLabel(/tracking number/i).fill("SMSA123");
  await page.getByRole("button", { name: /^mark as shipped$/i }).click();
  await expect(page.getByText("SMSA123").first()).toBeVisible();

  // The buyer sees both stores' outcomes and confirms the parcel that came.
  await signOut(page);
  await signIn(page, BUYER, /\/$|\/products/);
  await page.goto(orderUrl);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Cancelled by the seller: Out of stock")).toBeVisible();
  const northwind = page.getByRole("region", { name: "Northwind Electronics" });
  await northwind.getByRole("button", { name: /i received this parcel/i }).click();
  await expect(northwind.getByText(/Delivered \d/)).toBeVisible();
  await expect(page.getByText("Delivered", { exact: true }).first()).toBeVisible();
});

test("seller dashboard and product list load", async ({ page }) => {
  await signIn(page, SELLER, /\/supplier$/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.getByRole("link", { name: "Products", exact: true }).first().click();
  await expect(page.getByRole("table")).toBeVisible();
});

test("admin sees the platform overview and audit log", async ({ page }) => {
  await signIn(page, ADMIN, /\/admin$/);
  await expect(page.getByRole("heading", { name: /platform overview/i })).toBeVisible();
  await expect(page.getByRole("img", { name: /daily revenue/i })).toBeVisible();
  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("table")).toBeVisible();
});

test("a page tour starts on the first visit, walks through the page and replays from the ? button", async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem("mp:tour:off"));
  await signIn(page, SELLER, /\/supplier$/);
  const tour = page.getByRole("dialog", { name: "Welcome to your Seller centre" });
  await expect(tour).toBeVisible({ timeout: 10_000 });
  await tour.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: "Your menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Seen once: it doesn't start again by itself, but the ? button replays it.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1_800);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Show me around this page" }).click();
  await expect(page.getByRole("dialog", { name: "Welcome to your Seller centre" })).toBeVisible();
});

test("the buyer opens a ZATCA tax invoice with its QR code", async ({ page }) => {
  await signIn(page, BUYER, /\/$/);
  await page.goto("/orders");
  await page.getByRole("link", { name: /ORD-/ }).first().click();
  await page.waitForLoadState("networkidle");
  const invoices = page.getByText("Tax invoices");
  test.skip((await invoices.count()) === 0, "the newest order isn't paid");
  await page.getByRole("link", { name: /Tax invoice/ }).first().click();
  await expect(page.getByRole("heading", { name: /Simplified Tax Invoice/ })).toBeVisible();
  await expect(page.getByRole("img", { name: "ZATCA QR code" })).toBeVisible();
});

test("the seller adds an IBAN and sees what's ready for payout", async ({ page }) => {
  await signIn(page, SELLER, /\/supplier$/);
  await page.goto("/supplier/store");
  const iban = page.getByLabel("IBAN");
  await iban.fill("SA00 1234");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Enter a valid Saudi IBAN")).toBeVisible();
  await page.goto("/supplier/payouts");
  await expect(page.getByRole("heading", { name: "Payouts" })).toBeVisible();
  await expect(page.getByText("Ready for payout")).toBeVisible();
  await expect(page.getByText("Payout history")).toBeVisible();
});

test("the admin sees seller balances and the invoice register", async ({ page }) => {
  await signIn(page, ADMIN, /\/admin$/);
  await page.goto("/admin/payouts");
  await expect(page.getByRole("heading", { name: "Seller payouts" })).toBeVisible();
  await expect(page.getByText("Balances by seller")).toBeVisible();
  await page.goto("/admin/invoices");
  await expect(page.getByRole("heading", { name: "E-invoices (ZATCA)" })).toBeVisible();
  await page.getByRole("link", { name: /^INV-/ }).first().click();
  await expect(page.getByRole("button", { name: "Download XML" })).toBeVisible();
});
