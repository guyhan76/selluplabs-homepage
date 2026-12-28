import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

type Answer = { sent: boolean; status: number; kept: boolean };
const OK = { sent: true, status: 201, kept: true };
const GONE = { sent: false, status: 410, kept: false };

// The admin page with its real service worker. Only the push service is made up:
// `answers` is what it says to each test alert, and each sent one is delivered
// through the browser when `deliver` is on.
async function open(page: Page, answers: Answer[], { deliver = true, subscribed = false } = {}) {
  const saved: { method: string; endpoint: string; quiet?: boolean }[] = [];
  const origin = "http://127.0.0.1:4173";
  await page.context().grantPermissions(["notifications"], { origin });
  const cdp = await page.context().newCDPSession(page);
  let registrationId = "";
  cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
    registrationId = registrations.find((r) => !r.isDeleted)?.registrationId ?? registrationId;
  });
  await cdp.send("ServiceWorker.enable");
  await page.addInitScript((subscribed) => {
    let made = 0;
    let current: { endpoint: string; unsubscribe: () => Promise<boolean> } | null = null;
    const make = () =>
      (current = {
        endpoint: `https://fcm.googleapis.com/fcm/send/${++made}`,
        unsubscribe: async () => ((current = null), true),
      });
    if (subscribed) make();
    PushManager.prototype.subscribe = async () => (current ?? make()) as unknown as PushSubscription;
    PushManager.prototype.getSubscription = async () => current as unknown as PushSubscription;
    // Headless Chromium has no permission prompt to answer.
    Notification.requestPermission = async () => "granted";
    if (subscribed)
      navigator.serviceWorker.getRegistration = () => navigator.serviceWorker.register("/admin/sw.js");
  }, subscribed);
  await page.route("**/api/admin/inquiries*", (route) => route.fulfill({ json: { items: [], counts: {} } }));
  await page.route("**/api/admin/orders*", (route) => route.fulfill({ json: { orders: [], counts: {} } }));
  await page.route("**/api/admin/alerts", async (route) => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({ json: { publicKey: "BAAA" } });
    const body = route.request().postDataJSON();
    saved.push({ method, ...body });
    if (method === "DELETE" || body.quiet) return route.fulfill({ json: { ok: true } });
    const answer = answers.shift()!;
    await route.fulfill({ json: { ok: true, ...answer } });
    if (answer.sent && deliver) await cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId, data: "" });
  });
  await page.goto("/admin/index.html");
  await page.evaluate(() => (document.getElementById("orders")!.hidden = false));
  return saved;
}
const note = (page: Page) => page.locator("#alerts-note");
const toggle = (page: Page) => page.locator("#alerts");
const again = (page: Page) => page.getByRole("button", { name: "시험 알림 보내기" });

test("turning alerts on says that the test alert reached this device", async ({ page }) => {
  await open(page, [OK, OK]);
  await expect(again(page)).toBeHidden();
  await toggle(page).click();
  await expect(note(page)).toContainText("이 기기에 도착했습니다");
  await expect(toggle(page)).toContainText("알림 끄기");
  await again(page).click();
  await expect(note(page)).toContainText("이 기기에 도착했습니다");
});

test("a refused address is replaced with a new one", async ({ page }) => {
  const saved = await open(page, [GONE, GONE, OK]);
  await toggle(page).click();
  await expect(note(page)).toContainText("이 기기에 도착했습니다");
  expect(saved.map((s) => s.endpoint.split("/").pop())).toEqual(["1", "1", "2"]);
});

test("alerts do not look on when every address is refused", async ({ page }) => {
  await open(page, [GONE, GONE, GONE]);
  await toggle(page).click();
  await expect(note(page)).toContainText("알림을 켜지 못했습니다");
  await expect(toggle(page)).toContainText("알림 받기");
  await expect(again(page)).toBeHidden();
});

test("a push server failure is named, and alerts stay on", async ({ page }) => {
  const busy = { sent: false, status: 503, kept: true };
  await open(page, [busy, busy]);
  await toggle(page).click();
  await expect(note(page)).toContainText("오류 번호 503");
  await expect(toggle(page)).toContainText("알림 끄기");
});

test("an alert that never reaches the browser is not called a success", async ({ page }) => {
  await open(page, [OK], { deliver: false });
  await toggle(page).click();
  await expect(note(page)).toContainText("아직 도착하지 않았습니다", { timeout: 25_000 });
});

test("opening the admin page puts this device back on the server's list, without an alert", async ({ page }) => {
  const saved = await open(page, [], { subscribed: true });
  await expect.poll(() => saved.at(0)).toMatchObject({ method: "POST", quiet: true });
});

// The browser itself can refuse to register for alerts, for a moment or for good.
async function refuse(page: Page, name: string, times: number) {
  await page.evaluate(
    ([name, times]) => {
      const real = PushManager.prototype.subscribe;
      let left = times as number;
      PushManager.prototype.subscribe = function (options) {
        return left-- > 0 ? Promise.reject(new DOMException("refused", name as string)) : real.call(this, options);
      };
    },
    [name, times] as const,
  );
}

test("a browser that is not ready at first is asked again", async ({ page }) => {
  await open(page, [OK]);
  await refuse(page, "AbortError", 1);
  await toggle(page).click();
  await expect(note(page)).toContainText("이 기기에 도착했습니다");
});

test("a browser that keeps refusing says why", async ({ page }) => {
  await open(page, []);
  await refuse(page, "AbortError", 2);
  await toggle(page).click();
  await expect(note(page)).toContainText("구글 알림 서버에 연결하지 못했습니다");
  await expect(note(page)).toContainText("(AbortError)");
  await expect(toggle(page)).toContainText("알림 받기");
  await expect(toggle(page)).toBeEnabled();
});

test("the admin header carries the homepage logo on one line", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto("/admin/");
  const logo = page.getByRole("link", { name: "셀업랩스 홈" });
  await expect(logo).toHaveText("selluplabs.");
  const mark = logo.locator("img");
  await expect(mark).toHaveAttribute("src", "/favicon.svg?v=2");
  expect(await mark.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.locator("#logout").evaluate((button) => button.removeAttribute("hidden"));
  expect(await page.locator(".bar").evaluate((bar) => bar.clientHeight)).toBeLessThan(75);
});
