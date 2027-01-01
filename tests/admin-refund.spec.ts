import { expect, test } from "@playwright/test";
import { refundQuote } from "../worker/orders.js";

const NOW = "2027-01-04T02:00:00.000Z";
const base = {
  number: "S270104-AAAAAA", created_at: NOW, plan: "motion-4", planName: "모션 광고 영상 4편 + 이미지 4장", amount: 196_000, units: 4,
  format: "motion", method: "transfer", mode: "live", status: "paid", name: "테스트 상회", phone: "010-1234-5678", email: "a@example.com",
  product: "소금빵", points: "", size: "", photos: 0, refunded: 0, approved_at: null as string | null, refund_note: "",
};

// The admin page with the order kept here and the amounts from the real refundQuote.
async function open(page: import("@playwright/test").Page, patch: Partial<typeof base> = {}) {
  const order = { ...base, ...patch };
  const recorded: unknown[] = [];
  await page.route("**/api/admin/session", (route) => route.fulfill({ json: { ok: true } }));
  await page.route("**/api/admin/inquiries*", (route) => route.fulfill({ json: { inquiries: [], counts: { new: 0, done: 0 } } }));
  await page.route("**/api/admin/orders**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith("/approval")) {
      order.approved_at = request.method() === "POST" ? NOW : null;
      return route.fulfill({ json: { ok: true } });
    }
    if (url.pathname.endsWith("/refund")) {
      if (request.method() === "GET")
        return route.fulfill({ json: refundQuote(order, url.searchParams.get("reason")!, Number(url.searchParams.get("count"))) });
      const body = request.postDataJSON();
      recorded.push(body);
      const quote = refundQuote(order, body.reason, body.count)!;
      order.refunded = quote.total;
      order.refund_note = JSON.stringify({ ...quote, at: NOW });
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({ json: { orders: [order], open: 1 } });
  });
  await page.goto("/admin/");
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("admin:view", { detail: "inbox" })));
  await page.locator("#see-orders").evaluate((button: HTMLElement) => button.click());
  await expect(page.locator("#orders-list .name")).toHaveText("테스트 상회");
  return recorded;
}

test("the owner sees what a refund comes to, before and after the draft is approved", async ({ page }) => {
  const recorded = await open(page);
  const card = page.locator("#orders-list .card");
  await card.getByText("취소·환불 금액 계산").click();
  await expect(card.getByRole("status")).toContainText("시안 승인 전이라 전액 환불");
  await expect(card.getByRole("status")).toContainText("돌려드릴 금액 196,000원");
  await expect(card.getByLabel("제작을 시작한 영상")).toBeHidden();

  await card.getByRole("button", { name: "시안 승인 받음" }).click();
  await expect(card).toContainText("1월 4일 시안 승인");
  await card.getByText("취소·환불 금액 계산").click();
  await card.getByLabel("제작을 시작한 영상").selectOption("1");
  await expect(card.getByRole("status")).toContainText("제작을 시작한 영상 1편 값 −49,000원");
  await expect(card.getByRole("status")).toContainText("돌려드릴 금액 147,000원");
  await card.getByLabel("환불하는 이유").selectOption("company");
  await expect(card.getByLabel("제대로 전달한 영상")).toHaveValue("");
  await expect(card.getByRole("button", { name: /보냄으로 기록/ })).toBeHidden();
  await card.getByLabel("환불하는 이유").selectOption("change");
  await card.getByLabel("제작을 시작한 영상").selectOption("1");
  await expect(card.getByRole("status")).toContainText("돌려드릴 금액 147,000원");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("refund.png"), fullPage: true });

  await card.getByRole("button", { name: "147,000원 보냄으로 기록" }).click();
  expect(recorded).toHaveLength(0);
  await card.getByRole("button", { name: "한 번 더 누르면 147,000원 보냄으로 기록" }).click();
  await expect(card).toContainText("환불 계산(1월 4일)");
  expect(recorded).toEqual([{ reason: "change", count: 1, due: 147_000, refunded: 0, approved: true }]);
  await expect(card).toContainText("환불 147,000원");
});

test("a card refund points to NICEPAY and one-piece work has nothing to count", async ({ page }) => {
  await open(page, { method: "card", plan: "detail-6", planName: "상세페이지 6섹션", amount: 198_000, units: 1, format: "detail", approved_at: NOW });
  const card = page.locator("#orders-list .card");
  await card.getByText("취소·환불 금액 계산").click();
  await expect(card.getByRole("status")).toContainText("돌려드릴 금액이 없습니다.");
  await expect(card.locator("select")).toHaveCount(2);
  await expect(card.locator("select").nth(1)).toBeHidden();
  await card.getByLabel("환불하는 이유").selectOption("company");
  await card.getByLabel("제대로 전달한 상세페이지").selectOption("0");
  await expect(card.getByRole("status")).toContainText("나이스페이 관리자에서 주문번호 S270104-AAAAAA의 198,000원을 취소해 주세요.");
  await expect(card.getByRole("button", { name: /보냄으로 기록/ })).toBeHidden();
});
