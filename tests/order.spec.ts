import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PLANS, SIZES } from "../worker/orders.js";

const NUMBER = "S261228-7KQ2MD";
const PHOTO = "public/images/motion/bakery-still.webp";

async function open(page: Page, card = "off", path = "/order/", kakao = "", launchLeft = 0) {
  await page.route("**/api/orders/options", (route) => route.fulfill({ json: { card, kakao, launchLeft } }));
  const ready = page.waitForResponse("**/api/orders/options");
  await page.goto(path);
  await ready;
}
async function fill(page: Page) {
  await page.getByLabel("상품 또는 서비스 이름").fill("소금빵 6개입");
  await page.getByLabel("이름 또는 회사명").fill("테스트 상회");
  await page.getByLabel("휴대폰 번호").fill("010-1234-5678");
  await page.getByLabel("완성 파일 받을 이메일").fill("a@example.com");
  await page.getByLabel(/환불 규정을 확인했고/).check();
  await page.getByLabel(/쓸 권리가 있습니다/).check();
}

test("the homepage leads to the order page, whose prices match the server", async ({ page }) => {
  await page.goto("/#custom");
  await expect(page.getByRole("link", { name: /바로 주문하기/ }).first()).toHaveAttribute("href", "/order/?type=onepage");
  await open(page);
  for (const [id, plan] of Object.entries(PLANS)) {
    await page.locator(`input[name=format][value=${plan.format}]`).check({ force: true });
    await page.locator(`input[value=${id}]`).check({ force: true });
    await expect(page.locator("#sum-price")).toHaveText(plan.amount.toLocaleString("ko-KR") + "원");
    await expect(page.locator(".plan", { has: page.locator(`input[value=${id}]`) })).toContainText(
      plan.amount.toLocaleString("ko-KR") + "원",
    );
  }
  await expect(page.locator("#refund-after")).toHaveText("남은 영상만 환불");
  await expect(page.locator("#refund-rest")).toBeHidden();
  await page.getByText("자세히 보기").click();
  await expect(page.locator("#refund-rest")).toContainText("1편당 47,500원");
  await page.locator("input[value=motion-1]").check({ force: true });
  await expect(page.locator("#refund-after")).toHaveText("환불 불가");
  // Five one-page images are made one by one, so unmade ones are refunded.
  await page.locator("input[name=format][value=onepage]").check({ force: true });
  await page.locator("input[value=onepage-5]").check({ force: true });
  await expect(page.locator("#refund-after")).toHaveText("남은 이미지만 환불");
  await expect(page.locator("#refund-rest")).toContainText("1장당 30,000원");
  await expect(page.locator("footer")).toContainText("2026-서울마포-2946");
});

test("a transfer order is sent with its photo and confirmed", async ({ page }) => {
  await open(page);
  await expect(page.locator("#method-card")).toBeHidden();
  let sent = "";
  await page.route("**/api/orders", (route) => {
    sent = route.request().postDataBuffer()?.toString("latin1") ?? "";
    return route.fulfill({ status: 201, json: { number: NUMBER, method: "transfer" } });
  });
  await page.getByRole("button", { name: "주문 신청하기" }).click();
  await expect(page.getByText("상품이나 서비스 이름을 적어 주세요.")).toBeVisible();
  await expect(page.getByLabel("상품 또는 서비스 이름")).toBeFocused();
  expect(sent).toBe("");
  await page.locator("#files").setInputFiles(PHOTO);
  await expect(page.locator(".photo")).toHaveCount(1);
  await fill(page);
  await page.getByRole("button", { name: "주문 신청하기" }).click();
  await expect(page.getByRole("heading", { name: "주문을 받았어요." })).toBeVisible();
  await expect(page.locator("#done")).toContainText(NUMBER);
  await expect(page.locator("#done")).toContainText("입금 계좌를 문자로");
  await expect(page.locator("#done")).not.toContainText("상품 사진은");
  await expect(page.getByRole("link", { name: "홈으로 가기" })).toBeVisible();
  expect(sent).toContain("image/jpeg");
  expect(sent).toContain("\xff\xd8\xff");
  await page.getByRole("link", { name: "홈으로 가기" }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator("#hero-title")).toBeVisible();
});

test("card payment opens the card window, and a failed payment keeps what was typed", async ({ page }) => {
  await open(page, "live");
  await page.route("https://pay.nicepay.co.kr/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "window.AUTHNICE={requestPay:(o)=>{window.asked=o}}" }),
  );
  await page.route("**/api/orders", (route) =>
    route.fulfill({ status: 201, json: { number: NUMBER, method: "card", payment: { orderId: NUMBER, amount: 49500 } } }),
  );
  await fill(page);
  await page.getByRole("button", { name: "49,500원 결제하기" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { asked?: { orderId: string } }).asked?.orderId)).toBe(NUMBER);
  await page.goto("/order/?result=failed");
  await expect(page.locator("#form-error")).toContainText("결제가 끝나지 않았어요.");
  await expect(page.getByLabel("상품 또는 서비스 이름")).toHaveValue("소금빵 6개입");
  await page.goto(`/order/?result=paid&number=${NUMBER}`);
  await expect(page.getByRole("heading", { name: "결제가 끝났어요." })).toBeVisible();
  await expect(page.locator("#done")).toContainText("상품 사진은 help@selluplabs.com으로");
});

test("test card payment stays hidden from customers", async ({ page }) => {
  await open(page, "test");
  await expect(page.locator("#method-card")).toBeHidden();
  await open(page, "test", "/order/?card=test");
  await expect(page.locator("#method-card")).toBeVisible();
  await expect(page.locator("#card-note")).toContainText("테스트 결제");
});

test("questions go to KakaoTalk or a call placed to the Korean number, not the header", async ({ page }) => {
  await open(page, "off", "/order/", "https://pf.kakao.com/_test/chat");
  await expect(page.locator("header a")).toHaveCount(1);
  const ask = page.locator(".ask");
  await expect(ask.getByRole("link", { name: "카톡으로 상담하기" })).toHaveAttribute("href", "https://pf.kakao.com/_test/chat");
  await expect(ask.getByRole("link", { name: "전화 문의", exact: true })).toHaveAttribute("href", "tel:010-5635-6211");
  await expect(page.locator("footer a[href='tel:010-5635-6211']")).toContainText("010-5635-6211");
  await expect(page.locator("h1")).toHaveText("광고 이미지,셀업랩스에 맡기세요.");
  await expect(page.locator("video")).toHaveCount(0);
  // The headline has no order button of its own; the summary has the one.
  await expect(page.locator(".hero a")).toHaveCount(0);
  await expect(page.locator(".pay")).toContainText("부가세 포함");
});

test("a computer shows the order summary beside the form with its button in view", async ({ page }, info) => {
  test.skip(info.project.name === "mobile", "a phone keeps one column");
  await page.setViewportSize({ width: 1280, height: 680 });
  await open(page);
  await page.getByLabel("상품 또는 서비스 이름").scrollIntoViewIfNeeded();
  const [form, pay] = await Promise.all([page.locator("#plans").boundingBox(), page.locator(".pay").boundingBox()]);
  expect(pay!.x).toBeGreaterThan(form!.x + form!.width);
  await expect(page.locator("#submit")).toBeInViewport({ ratio: 1 });
});

test("ten photos fit in one order", async ({ page }) => {
  await open(page);
  let size = 0;
  let count = 0;
  await page.route("**/api/orders", (route) => {
    const body = route.request().postDataBuffer()!;
    size = body.length;
    count = body.toString("latin1").split("image/jpeg").length - 1;
    return route.fulfill({ status: 201, json: { number: NUMBER, method: "transfer" } });
  });
  // Noise is the hardest picture to compress.
  const noise = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(1600, 1200);
    const context = canvas.getContext("2d")!;
    const image = context.createImageData(1600, 1200);
    for (let i = 0; i < image.data.length; i += 1) image.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
    context.putImageData(image, 0, 0);
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 })).arrayBuffer());
    let text = "";
    for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(text);
  });
  const file = { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from(noise, "base64") };
  await page.locator("#files").setInputFiles(Array(11).fill(file));
  await expect(page.locator("#files-error")).toHaveText("사진은 10장까지 보낼 수 있어요.", { timeout: 20_000 });
  await expect(page.locator(".photo")).toHaveCount(10);
  await fill(page);
  await page.getByRole("button", { name: "주문 신청하기" }).click();
  await expect(page.getByRole("heading", { name: "주문을 받았어요." })).toBeVisible({ timeout: 20_000 });
  expect(count).toBe(10);
  expect(size).toBeLessThan(4_550_000);
});

test("the KakaoTalk button appears once the channel has an address", async ({ page }) => {
  await open(page);
  await expect(page.locator("#kakao")).toBeHidden();
  await open(page, "off", "/order/", "https://pf.kakao.com/_test/chat");
  await expect(page.getByRole("link", { name: "카톡으로 상담하기" })).toHaveAttribute("href", "https://pf.kakao.com/_test/chat");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("the order page is accessible and fits every width", async ({ page }) => {
  await open(page, "live");
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations).toEqual([]);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("each kind opens with its own packages, and the launch price is sent only when agreed", async ({ page }) => {
  await open(page, "off", "/order/?type=carousel", "", 3);
  await expect(page.locator("input[name=format][value=carousel]")).toBeChecked();
  await expect(page.locator(".plan:visible")).toHaveCount(2);
  await expect(page.locator(".plan:visible .plan-name")).toHaveText(["캐러셀 5장 1세트", "캐러셀 10장 1세트"]);
  await expect(page.locator("#sum-price")).toHaveText("99,000원");
  await expect(page.locator("#launch-left")).toHaveText(" · 남은 3건");
  await page.getByText("런칭 특가 20% 받기").click();
  await expect(page.locator("#sum-price")).toHaveText("79,200원");
  await expect(page.locator("#sum-name")).toHaveText("캐러셀 5장 1세트 (런칭 특가)");
  // Motion ads are not part of the offer.
  await page.locator("input[name=format][value=motion]").check({ force: true });
  await expect(page.locator("#launch-box")).toBeHidden();
  await expect(page.locator("#sum-price")).toHaveText("49,500원");
  await page.locator("input[name=format][value=detail]").check({ force: true });
  await expect(page.locator("#sum-price")).toHaveText("158,400원");
  await expect(page.getByLabel(/상품 특징/)).toBeVisible();
  let sent = "";
  await page.route("**/api/orders", (route) => {
    sent = route.request().postDataBuffer()?.toString("utf8") ?? "";
    return route.fulfill({ status: 201, json: { number: NUMBER, method: "transfer" } });
  });
  await fill(page);
  await page.getByRole("button", { name: "158,400원 주문 신청하기" }).click();
  await expect(page.locator("#done")).toContainText("시안을 먼저 보여 드려요");
  expect(sent).toContain('name="plan"\r\n\r\ndetail-6');
  expect(sent).toContain('name="launch"\r\n\r\nyes');
});

test("with no launch places left, the offer is not shown", async ({ page }) => {
  await open(page, "off", "/order/?plan=onepage-5");
  await expect(page.locator("input[value=onepage-5]")).toBeChecked();
  await expect(page.locator("#launch-box")).toBeHidden();
  await expect(page.locator("#sum-price")).toHaveText("150,000원");
});

test("a picture order carries the size of the place it is for", async ({ page }) => {
  await open(page, "off", "/order/?type=onepage");
  await expect(page.locator(".size:visible")).toHaveCount(5);
  await expect(page.locator("#sum-size")).toHaveText("인스타 게시물·피드 광고 · 세로 4:5 · 1080×1350");
  // The page and the server name the same places and sizes.
  const shown = await page.locator(".size").evaluateAll((nodes) =>
    nodes.map((node) => [node.querySelector("input")!.value, node.querySelector("strong")!.textContent!, node.querySelector(".size-detail")!.textContent!]),
  );
  expect(shown.map(([id]) => id)).toEqual(Object.keys(SIZES));
  for (const [id, name, detail] of shown) {
    const size = SIZES[id as keyof typeof SIZES];
    expect(size.startsWith(name)).toBe(true);
    if (!id.endsWith("-other")) expect(size).toContain(detail.split(" · ").at(-1)!);
  }
  let sent = "";
  await page.route("**/api/orders", (route) => {
    sent = route.request().postDataBuffer()?.toString("utf8") ?? "";
    return route.fulfill({ status: 201, json: { number: NUMBER, method: "transfer" } });
  });
  await fill(page);
  await page.locator("input[name=size][value=onepage-other]").check({ force: true });
  await page.getByRole("button", { name: "주문 신청하기" }).click();
  await expect(page.getByLabel("올릴 곳 또는 규격")).toBeFocused();
  expect(sent).toBe("");
  // Another kind has its own places; motion ads have one size.
  await page.locator("input[name=format][value=motion]").check({ force: true });
  await expect(page.locator("#sizes")).toBeHidden();
  await expect(page.locator("#sum-size")).toHaveText("");
  await page.locator("input[name=format][value=detail]").check({ force: true });
  await expect(page.locator("#sum-size")).toHaveText("스마트스토어·G마켓·옥션 · 가로 860px");
  await expect(page.locator("#size-note")).toHaveText("세로 길이는 내용에 맞춰 정해요.");
  await page.locator("input[name=format][value=carousel]").check({ force: true });
  await expect(page.locator(".size:visible")).toHaveCount(4);
  await expect(page.locator("#size-other")).toBeHidden();
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations).toEqual([]);
  await page.locator("input[name=size][value=carousel-square]").check({ force: true });
  await page.getByRole("button", { name: "주문 신청하기" }).click();
  await expect(page.locator("#done")).toBeVisible();
  expect(sent).toContain('name="size"\r\n\r\ncarousel-square');
  expect(sent).not.toContain('name="sizeNote"');
});

test("the form has no hidden text field for a browser to fill in", async ({ page }) => {
  await open(page);
  const hidden = await page.locator("#order input:not([type=radio]):not([type=checkbox]):not([type=file])").evaluateAll((inputs) =>
    inputs.filter((input) => input.getBoundingClientRect().right < 0 || input.getAttribute("aria-hidden") === "true").length,
  );
  expect(hidden).toBe(0);
});

test("a transfer order shows where to pay as soon as it is saved", async ({ page }) => {
  await page.route("**/api/orders/options", (route) => route.fulfill({ json: { card: "off", kakao: "", bank: true, launchLeft: 0 } }));
  await page.goto("/order/?type=onepage");
  await expect(page.locator("#transfer-note")).toHaveText("주문하면 입금 계좌가 바로 나와요.");
  await expect(page.locator("#bank")).toBeHidden();
  await page.route("**/api/orders", (route) =>
    route.fulfill({
      status: 201,
      json: { number: NUMBER, method: "transfer", amount: 33000, bank: { name: "시험은행", account: "000-0000-0000", holder: "시험 예금주" } },
    }),
  );
  await fill(page);
  await page.getByRole("button", { name: "주문 신청하기" }).click();
  await expect(page.locator("#bank")).toContainText("33,000원");
  await expect(page.locator("#bank")).toContainText("시험은행 000-0000-0000");
  await expect(page.locator("#bank")).toContainText("시험 예금주");
  await expect(page.locator("#done-steps")).not.toContainText("문자로");
  await page.getByRole("button", { name: "계좌번호 복사" }).click();
  await expect(page.locator("#bank-copy")).not.toHaveText("계좌번호 복사");
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations).toEqual([]);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
