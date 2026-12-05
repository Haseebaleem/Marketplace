import { expect, test, type Page } from "@playwright/test";

const BUYER = { email: "buyer@demo.local", password: "Password123" };
const SELLER = { email: "northwind@demo.local", password: "Password123" };
const ADMIN = { email: "admin@marketplace.local", password: "ChangeMe123!" };
/** MOCK_DECLINE_CARD in the shared package: the demo gateway always declines it. */
const DECLINE_CARD = "4000 0000 0000 0002";

// The site opens in Arabic by default; these tests read English labels.
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "locale", value: "en", url: baseURL ?? "http://localhost:3000" }]);
});

async function signIn(page: Page, who: { email: string; password: string }, landing: RegExp) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(landing);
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
