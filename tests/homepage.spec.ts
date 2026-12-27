import { devices, expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { generatedCategories, allExamples } from "../src/generatedExamples";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import jsQR from "jsqr";

// Start buttons depend on the device (src/start.tsx): Android goes to the app on
// Google Play, iPhone to the web studio, and a PC chooses in a small window.
const WEB_STUDIO = "https://aiadcast-next.onrender.com/";
const PLAY_APP = "https://play.google.com/store/apps/details?id=com.selluplabs.aiadcast.next";

const isAndroid = (project: string) => project === "mobile";

// A section's own button keeps its page of the studio when it goes to the web.
async function expectStart(page: Page, project: string, name: string, hash: string) {
  if (isAndroid(project)) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("href", PLAY_APP);
    return;
  }
  await page.getByRole("button", { name, exact: true }).click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "웹에서 시작하기" }),
  ).toHaveAttribute("href", `${WEB_STUDIO}?lang=ko#${hash}`);
  await page.keyboard.press("Escape");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

test("first screen explains the business and loads real product output without JavaScript errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "사진을 광고로 바꾸세요.",
  );
  await expect(page.locator(".campaign-description")).toContainText(
    "캐러셀은\u00a05분이면 완성됩니다",
  );
  await expect(page.locator(".campaign-description")).toContainText("상세페이지도");
  await expect(page.locator(".hero-facts")).toContainText("상업적 이용 가능");
  // The heading stays on one line on every tested screen.
  const heading = await page
    .getByRole("heading", { level: 1 })
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return element.getBoundingClientRect().height / parseFloat(style.lineHeight);
    });
  expect(heading).toBeLessThan(1.5);
  await expect(page.locator(".campaign-description")).toBeInViewport();
  await expect(page.locator(".campaign-intro .studio-button")).toBeInViewport();
  await expect(page.locator("footer")).toContainText("셀업랩스 주식회사");
  await expect(page.locator("footer")).toContainText("대표이사 한동석");
  await expect(page.locator("#technology")).toContainText("특허 1건 출원");
  await expect(page.locator("#technology")).toContainText("10-2026-0158120");
  await expect(page.locator(".hero-ad img")).toHaveCount(3);
  const photo = page.locator(".hero-ads .is-lead img");
  await expect(photo).toBeInViewport();
  await expect
    .poll(() =>
      photo.evaluate(
        (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
      ),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("all 60 supplied originals remain intact and all delivery previews are available", async ({
  request,
}) => {
  expect(allExamples).toHaveLength(60);
  expect(new Set(allExamples.map((example) => example.id)).size).toBe(60);
  const manifest = JSON.parse(
    await readFile("public/images/examples/provenance.json", "utf8"),
  );
  expect(manifest).toHaveLength(60);
  for (const example of allExamples) {
    const original = await readFile(`public${example.src}`);
    const record = manifest.find((item: { file: string }) =>
      example.src.endsWith(`/${item.file}`),
    );
    expect(createHash("sha256").update(original).digest("hex")).toBe(
      record.sha256,
    );
    const metadata = await sharp(original).metadata();
    expect([metadata.width, metadata.height]).toEqual([
      example.width,
      example.height,
    ]);
    const response = await request.get(example.thumbnail);
    expect(response.ok(), example.thumbnail).toBe(true);
    const preview = await sharp(await response.body()).metadata();
    expect(preview.format).toBe("webp");
    expect(preview.width).toBeLessThanOrEqual(640);
    expect(
      Math.abs(
        preview.width! / preview.height! - example.width / example.height,
      ),
    ).toBeLessThan(0.002);
  }
});

test("five categories expose every result with accurate formats and working original images", async ({
  page,
}) => {
  await page.getByRole("button", { name: "60장 모두 보기" }).click();
  const gallery = page.locator(".generated-showcase");
  for (const category of generatedCategories) {
    const button = gallery.getByRole("button", {
      name: category.name,
      exact: true,
    });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("generated-image")).toHaveCount(8);
    await gallery
      .getByRole("button", {
        name: `전체 ${category.examples.length}개 펼치기`,
        exact: true,
      })
      .click();
    await expect(page.getByTestId("generated-image")).toHaveCount(
      category.examples.length,
    );
    const ids = await page
      .getByTestId("generated-image")
      .evaluateAll((images) =>
        images.map((img) => img.getAttribute("data-original")),
      );
    expect(ids).toEqual(category.examples.map((example) => example.src));
    const last = category.examples.at(-1)!;
    await gallery
      .getByRole("button", {
        name: `${last.title} 이미지 크게 보기`,
        exact: true,
      })
      .click();
    const image = page.locator(".case-dialog-image");
    await expect
      .poll(() =>
        image.evaluate((img: HTMLImageElement) => [
          img.naturalWidth,
          img.naturalHeight,
        ]),
      )
      .toEqual([last.width, last.height]);
    await page.keyboard.press("Escape");
  }
  await gallery.getByRole("button", { name: "쇼핑백", exact: true }).click();
  await gallery
    .getByRole("button", { name: "2:3 포스터", exact: true })
    .click();
  await expect(page.getByTestId("generated-image")).toHaveCount(3);
  await gallery
    .getByRole("button", { name: "9:16 카드뉴스", exact: true })
    .click();
  await expect(page.getByTestId("generated-image")).toHaveCount(7);
  await gallery.getByRole("button", { name: "용기", exact: true }).click();
  await expect(
    gallery.getByRole("button", { name: "2:3 포스터", exact: true }),
  ).toHaveCount(0);
  await expect(
    gallery.getByRole("button", { name: "전체 비율", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("gallery search, pagination, full expansion, and empty state work together", async ({
  page,
}) => {
  await page.getByRole("button", { name: "60장 모두 보기" }).click();
  const gallery = page.locator(".generated-showcase");
  await expect(page.getByTestId("generated-image")).toHaveCount(8);
  await gallery
    .getByRole("button", { name: "12개 더 보기", exact: true })
    .click();
  await expect(page.getByTestId("generated-image")).toHaveCount(20);
  await gallery
    .getByRole("button", { name: "전체 60개 펼치기", exact: true })
    .click();
  await expect(page.getByTestId("generated-image")).toHaveCount(60);
  await expect(gallery.getByRole("status")).toHaveText("60 / 60 CASES");
  await gallery
    .getByRole("button", { name: "대표 사례만 보기", exact: true })
    .click();
  await expect(page.getByTestId("generated-image")).toHaveCount(8);
  await gallery
    .getByRole("button", { name: "2:3 포스터", exact: true })
    .click();
  await expect(page.getByTestId("generated-image")).toHaveCount(6);
  await gallery.getByRole("button", { name: "전체 비율", exact: true }).click();
  await gallery.getByRole("searchbox", { name: "상품 검색" }).fill("화장품");
  await expect(page.getByTestId("generated-image")).toHaveCount(1);
  await gallery.getByRole("searchbox", { name: "상품 검색" }).fill("유리 용기");
  await expect(page.getByTestId("generated-image")).toHaveCount(4);
  await gallery
    .getByRole("searchbox", { name: "상품 검색" })
    .fill("검색결과없는상품");
  await expect(
    gallery.getByText("검색 조건에 맞는 사례가 없습니다."),
  ).toBeVisible();
  await expect(page.getByTestId("generated-image")).toHaveCount(0);
  await gallery.getByRole("button", { name: "필터 초기화" }).click();
  await expect(page.getByTestId("generated-image")).toHaveCount(8);
  await expect(
    gallery.getByRole("searchbox", { name: "상품 검색" }),
  ).toHaveValue("");
});

test("lightbox navigates all filtered results beyond the first page and restores focus", async ({
  page,
}) => {
  await page.getByRole("button", { name: "60장 모두 보기" }).click();
  const gallery = page.locator(".generated-showcase");
  await gallery.getByRole("button", { name: "쇼핑백", exact: true }).click();
  const trigger = gallery.getByRole("button", {
    name: "브랜드 쇼핑백 이미지 크게 보기",
    exact: true,
  });
  await trigger.click();
  const dialog = page.locator(".case-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: "원본 보기" })).toHaveAttribute(
    "href",
    "/images/examples/bag-1.png",
  );
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.locator("h2")).toHaveText("맞춤형 쇼핑백");
  await expect(dialog.getByRole("link", { name: "원본 보기" })).toHaveAttribute(
    "href",
    "/images/examples/bag-10.png",
  );
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator("h2")).toHaveText("브랜드 쇼핑백");
  await expect(dialog.locator(".case-install")).toBeVisible();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("the start button says and does the right thing on each device", async ({
  page,
}, info) => {
  const first = page.locator(".campaign-intro .studio-button");
  // One start button only: the closing "next ad" section with a second one is gone.
  await expect(page.locator("#get-app")).toHaveCount(0);
  if (isAndroid(info.project.name)) {
    for (const button of [first]) {
      await expect(button).toHaveText("앱에서 광고 만들기");
      await expect(button).toHaveAttribute("href", PLAY_APP);
    }
    await expect(page.locator(".campaign-intro .start-hint")).toHaveCount(0);
    await expect(page.locator(".header-login, .mobile-login")).toHaveCount(0);
    return;
  }
  await expect(page.locator(".header-login")).toHaveAttribute(
    "href",
    `${WEB_STUDIO}?lang=ko`,
  );
  for (const button of [first]) {
    await expect(button).toHaveText("앱으로 광고 만들기");
    await button.click();
    const start = page.getByRole("dialog", { name: "어디서 만드시겠어요?" });
    await expect(start.getByRole("link", { name: "웹에서 시작하기" })).toHaveAttribute(
      "href",
      `${WEB_STUDIO}?lang=ko`,
    );
    await expect(
      start.getByRole("link", { name: "Google Play에서 aiadcast 열기" }),
    ).toHaveAttribute("href", PLAY_APP);
    await expect(start).toContainText("크레딧은 안드로이드 앱에서만");
    await page.keyboard.press("Escape");
    await expect(start).not.toBeVisible();
    await expect(button).toBeFocused();
  }
});

test("the start window's QR code opens the app page and passes accessibility checks", async ({
  page,
}, info) => {
  test.skip(isAndroid(info.project.name), "phones go straight to the app");
  await page.locator(".campaign-intro .studio-button").click();
  const code = page.locator(".start-dialog[open] .start-qr");
  const { data, info: size } = await sharp(await code.screenshot())
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect(jsQR(new Uint8ClampedArray(data), size.width, size.height)?.data).toBe(PLAY_APP);
  const { violations } = await new AxeBuilder({ page })
    .include(".start-dialog[open]")
    .analyze();
  expect(violations).toEqual([]);
});

test("the start window opens over an example and closing it returns there", async ({
  page,
}, info) => {
  test.skip(isAndroid(info.project.name), "phones go straight to the app");
  await page.locator("#packaging").getByRole("button", { name: "60장 모두 보기" }).click();
  await page.locator(".generated-showcase button:has(img)").first().click();
  await page.locator(".case-install").click();
  const start = page.getByRole("dialog", { name: "어디서 만드시겠어요?" });
  await expect(start).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(start).not.toBeVisible();
  await expect(page.locator(".case-dialog")).toBeVisible();
});

test("an iPhone starts on the web and is told where credits are sold", async ({
  browser,
}, info) => {
  test.skip(isAndroid(info.project.name), "one run is enough");
  const { defaultBrowserType: _, ...iphone } = devices["iPhone 13"];
  const context = await browser.newContext({ ...iphone, baseURL: info.project.use.baseURL });
  const phone = await context.newPage();
  await phone.goto("/");
  const start = phone.locator(".campaign-intro .studio-button");
  await expect(start).toHaveText("웹에서 광고 만들기");
  await expect(start).toHaveAttribute("href", `${WEB_STUDIO}?lang=ko`);
  await expect(phone.locator(".campaign-intro .start-hint")).toContainText("안드로이드 앱에서만");
  await expect(phone.locator("#pricing .credit-button")).toHaveCount(0);
  await expect(phone.locator("#pricing .start-hint")).toContainText("아직 살 수 없어요");
  await phone.getByRole("button", { name: "메뉴 열기" }).click();
  await expect(phone.locator(".mobile-login")).toBeVisible();
  await phone.goto("/?lang=en");
  await expect(start).toHaveAttribute("href", `${WEB_STUDIO}?lang=en`);
  await context.close();
});

test("comparison, steps and pricing state the confirmed figures", async ({
  page,
}, info) => {
  await expect(page.locator("#compare")).toContainText("1장 20,000원");
  await expect(page.locator("#compare")).toContainText("1장 1,990원월 베이직 기준");
  await expect(page.locator(".hero-facts")).toHaveText(/^이미지\s1장\s1,990원\(월\s베이직\s기준\) · /);
  await expect(
    page.locator("#compare a[href='https://kmong.com/gig/465345']"),
  ).toHaveText("출처");
  await expect(page.locator("#how li")).toHaveCount(3);
  const pricing = page.locator("#pricing");
  await expect(pricing.locator(".plan-list .plan-card")).toHaveCount(4);
  await expect(pricing.locator(".price-kind")).toHaveText("로 직접 만들 때 요금");
  await expect(pricing.locator(".price-kind img")).toHaveAttribute("alt", "aiadcast");
  // Made to order has its own section right under the prices.
  const made = page.locator("#pricing + #made-to-order");
  await expect(made.locator(".made-card")).toHaveCount(4);
  await expect(made.locator(".made-name")).toHaveText(["원페이지 이미지", "캐러셀", "상세페이지", "모션 8초 광고"]);
  await expect(made.locator(".made-card").first()).toContainText("26,400원부터");
  await expect(made.locator(".made-card").last()).toContainText("49,500원부터");
  await expect(made.getByRole("link", { name: /주문제작 가격 보기/ })).toHaveAttribute("href", "#custom");
  await expect(pricing.locator(".credit-rates")).toHaveText(
    "이미지 1장5크레딧모션 8초16크레딧",
  );
  await expect(pricing.locator(".plan-list .plan-card")).toHaveText([
    "베이직39,800원 / 월매월 100크레딧이미지 20장1장 1,990원",
    "비즈니스89,500원 / 월매월 250크레딧이미지 50장1장 1,790원",
    "울트라159,000원 / 월매월 500크레딧이미지 100장1장 1,590원",
    "1회 결제44,000원100크레딧이미지 20장1장 2,200원",
  ]);
  // Nothing is written under the button.
  await expect(pricing.locator(".lean-footnote, .start-hint")).toHaveCount(0);
  if (isAndroid(info.project.name)) {
    await expect(
      pricing.getByRole("link", { name: "앱에서 크레딧 충전" }),
    ).toHaveAttribute("href", PLAY_APP);
    return;
  }
  await pricing.getByRole("button", { name: "크레딧 충전 방법 보기" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "크레딧은 앱에서 충전해요." })
      .getByRole("link", { name: "Google Play에서 aiadcast 열기" }),
  ).toHaveAttribute("href", PLAY_APP);
});

test("no link offers the early-model app that is not the upgraded release", async ({
  page,
}) => {
  await expect(page.locator('a[href*="kr.co.beehivecorp.aiadcast"]')).toHaveCount(0);
});

test("app dialog has a real screenshot and links to Google Play", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "모바일 앱 살펴보기", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "aiadcast 모바일 앱" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Google Play에서 보기" }),
  ).toHaveAttribute("href", PLAY_APP);
  expect(
    await dialog
      .locator("img")
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
});

test("contact form saves the inquiry to the site and confirms it", async ({
  page,
}) => {
  const sent: Record<string, string>[] = [];
  await page.route("**/api/inquiries", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { ok: true } });
  });
  await page.getByRole("button", { name: "문의하기", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "상담 문의하기" })).toBeVisible();
  // The heading follows the chosen inquiry type, so hold the dialog itself.
  const dialog = page.locator(".contact-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "문의 보내기", exact: true }).click();
  await expect(dialog.locator(".field-error")).toHaveText([
    "이름이나 회사명을 적어주세요.",
    "연락처나 이메일 중 하나는 꼭 적어주세요.",
    "문의 내용을 적어주세요.",
  ]);
  await expect(dialog.getByLabel("이름 / 회사명")).toBeFocused();
  await dialog.getByLabel("이름 / 회사명").fill("브라우저 검증 회사");
  await dialog
    .getByLabel("문의 유형")
    .selectOption({ label: "상세페이지 제작 문의" });
  await dialog.getByLabel("문의 내용").fill("자동 검증용 문의 내용입니다.");
  await dialog.getByRole("button", { name: "문의 보내기", exact: true }).click();
  await expect(dialog.locator(".field-error")).toHaveText([
    "연락처나 이메일 중 하나는 꼭 적어주세요.",
  ]);
  expect(sent).toHaveLength(0);
  await dialog.getByLabel("연락처").fill("010-1234-5678");
  await expect(dialog.locator(".form-note")).toContainText("1년간 보관");
  await expect(
    dialog.locator(".form-note a[href='/privacy/#data']"),
  ).toHaveText("개인정보처리방침");
  await dialog.getByRole("button", { name: "문의 보내기", exact: true }).click();
  await expect(dialog).toContainText("문의가 접수되었습니다.");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    name: "브라우저 검증 회사",
    phone: "010-1234-5678",
    type: "detail",
    language: "ko",
    website: "",
  });
  await dialog.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "문의하기", exact: true }),
  ).toBeFocused();
});

test("contact form sends a short message and stays open on a click outside", async ({
  page,
}) => {
  const sent: Record<string, string>[] = [];
  await page.route("**/api/inquiries", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { ok: true } });
  });
  await page.getByRole("button", { name: "문의하기", exact: true }).click();
  const dialog = page.locator(".contact-dialog");
  const message = dialog.getByLabel("문의 내용");
  await dialog.getByLabel("이름 / 회사명").fill("브라우저 검증 회사");
  await dialog.getByLabel("회신 이메일").fill("tester@");
  await message.fill("test");
  await dialog.getByRole("button", { name: "문의 보내기", exact: true }).click();
  await expect(dialog.locator(".field-error")).toHaveText(["이메일 주소를 다시 확인해주세요."]);
  await dialog.getByLabel("회신 이메일").fill("tester@example.com");
  await expect(dialog.locator(".field-error")).toHaveCount(0);
  // The close button stays in view however far the form is scrolled.
  await dialog.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(dialog.getByRole("button", { name: "문의 창 닫기" })).toBeInViewport({ ratio: 1 });
  // A plain click outside, then a text selection dragged past the edge.
  await page.mouse.click(3, 300);
  await expect(dialog).toBeVisible();
  await message.scrollIntoViewIfNeeded();
  const box = (await message.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(2, box.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await expect(message).toHaveValue("test");
  await dialog.getByRole("button", { name: "문의 보내기", exact: true }).click();
  await expect(dialog).toContainText("문의가 접수되었습니다.");
  expect(sent).toHaveLength(1);
  expect(sent[0].message).toBe("test");
});

test("contact form keeps the draft and offers email when saving fails", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("**/api/inquiries", (route) =>
    route.fulfill({ status: 503, json: { error: "storage_unavailable" } }),
  );
  await page.getByRole("button", { name: "문의하기", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "상담 문의하기" })).toBeVisible();
  // The heading follows the chosen inquiry type, so hold the dialog itself.
  const dialog = page.locator(".contact-dialog");
  await dialog.getByLabel("이름 / 회사명").fill("브라우저 검증 회사");
  await dialog.getByLabel("회신 이메일").fill("tester@example.com");
  await dialog
    .getByLabel("문의 유형")
    .selectOption({ label: "제휴·기타 문의" });
  await dialog.getByLabel("문의 내용").fill("자동 검증용 문의 내용입니다.");
  await dialog.getByRole("button", { name: "문의 보내기", exact: true }).click();
  await expect(dialog.getByRole("status").last()).toContainText(
    "문의를 저장하지 못했습니다",
  );
  await expect(dialog.getByLabel("이름 / 회사명")).toHaveValue("브라우저 검증 회사");
  await expect(
    dialog.getByRole("link", { name: "이메일로 보내기" }),
  ).toHaveAttribute("href", /^mailto:help@selluplabs\.com\?subject=/);
  await dialog.getByRole("button", { name: "내용 복사", exact: true }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("help@selluplabs.com");
  expect(copied).toContain("제휴·기타 문의");
});

test("FAQ answers expand and collapse and navigation reaches the right section", async ({
  page,
  isMobile,
}) => {
  const button = page.getByRole("button", { name: /어떤 이미지 비율로/ });
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#faq-answer-3")).toContainText("스토리 9:16");
  await button.click();
  await expect(page.locator("#faq-answer-3")).toBeHidden();
  if (isMobile) {
    await page.getByRole("button", { name: "메뉴 열기" }).click();
    await page
      .getByRole("navigation", { name: "모바일 메뉴" })
      .getByRole("link", { name: "캐러셀", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "메뉴 열기" }),
    ).toHaveAttribute("aria-expanded", "false");
  } else {
    await page
      .getByRole("navigation", { name: "주 메뉴" })
      .getByRole("link", { name: "캐러셀", exact: true })
      .click();
  }
  await expect(page).toHaveURL(/#carousel$/);
});

test("page has no detected WCAG A/AA accessibility violations", async ({
  page,
}) => {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("contact dialog is accessible", async ({ page }) => {
  await page.getByRole("button", { name: "문의하기", exact: true }).click();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("layout fits narrow phones, tablets, and wide desktop screens", async ({
  page,
}) => {
  for (const width of [320, 375, 390, 680, 768, 900, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `overflow at ${width}px`,
    ).toBeLessThanOrEqual(width);
  }
});

test("company contact information is accurate and actionable in both languages", async ({
  page,
}) => {
  const address =
    "서울특별시 마포구 양화로 176, 동교동 스타피카소 지하2층 비2001-30호 (동교동)";
  const footer = page.locator("footer");
  await expect(footer).toContainText(address);
  await expect(footer).toContainText("통신판매업신고 2026-서울마포-2946");
  await expect(footer.locator("a[href='tel:+821056356211']")).toHaveText(
    "☎️ 010-5635-6211",
  );
  await expect(
    footer.locator("a[href='mailto:help@selluplabs.com']"),
  ).toHaveText("help@selluplabs.com");
  await expect(page.locator("#about")).toContainText("벤처기업 확인");
  await expect(page.locator("#about")).toContainText("특허 1건 출원");
  await expect(page.locator("#about")).toContainText("연구개발전담부서");
  // Every inquiry, short-form included, goes through one consultation form.
  await expect(page.locator("#about")).toContainText("셀업랩스가 만듭니다.");
  await expect(page.locator("#about").getByRole("button")).toHaveCount(1);
  await page.getByRole("button", { name: "상담 문의하기" }).click();
  await expect(page.getByRole("dialog", { name: "상담 문의하기" })).toBeVisible();
  await expect(page.getByLabel("문의 유형").locator("option")).toHaveText([
    "광고 이미지 제작 문의",
    "상세페이지 제작 문의",
    "숏폼 대행 문의",
    "제휴·기타 문의",
  ]);
  await page.getByLabel("문의 유형").selectOption("shortform");
  await expect(page.getByLabel("문의 내용")).toHaveAttribute("placeholder", /인스타그램 계정/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(footer).toContainText("176 Yanghwa-ro");
  await expect(footer.locator("a[href='tel:+821056356211']")).toHaveText(
    "☎️ +82 10-5635-6211",
  );
  await expect(page.locator("#about")).toContainText("Certified venture company");
  await expect(page.locator("#about")).toContainText("1 patent application");
});

test("language choice has shareable URLs, persistence, explicit overrides and browser history", async ({
  page,
}) => {
  await page.goto("/?lang=ko#cases");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page).toHaveURL(/\?lang=en#cases$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle(
    "selluplabs | aiadcast One-page and Carousel Ads",
  );
  await expect(page.locator("link[rel='canonical']")).toHaveAttribute(
    "href",
    "https://www.selluplabs.com/?lang=en",
  );
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "한국어", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
  await page.goBack();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto("/?lang=ko");
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
});

test("English gallery, FAQ and app introduction are translated and functional", async ({
  page,
}) => {
  await page.goto("/?lang=en");
  await page.getByRole("button", { name: "See all 60" }).click();
  await page
    .getByRole("button", { name: "Show all 60 examples", exact: true })
    .click();
  await expect(page.locator(".gallery-card")).toHaveCount(60);
  expect(await page.locator(".gallery-grid").innerText()).not.toMatch(
    /[가-힣]/,
  );
  await page.getByRole("searchbox", { name: "Search products" }).fill("glass");
  await expect(page.locator(".gallery-card")).toHaveCount(4);
  await page
    .getByRole("button", { name: "Enlarge Glass perfume bottle", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Glass perfume bottle" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Clear search" }).click();
  await page
    .getByRole("button", {
      name: "Which image formats are available?",
      exact: true,
    })
    .click();
  await expect(page.locator(".faq-list")).toContainText("vertical story 9:16");
  await page
    .getByRole("button", { name: "Explore the mobile app", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "The aiadcast mobile app" }),
  ).toBeVisible();
  expect(await page.locator(".app-dialog").innerText()).not.toMatch(/[가-힣]/);
  await page.keyboard.press("Escape");
  expect(await page.locator("body").innerText()).not.toMatch(/[가-힣]/);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
});

test("English contact form keeps the draft across languages and sends it", async ({
  page,
}) => {
  const sent: Record<string, string>[] = [];
  await page.route("**/api/inquiries", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { ok: true } });
  });
  await page.getByRole("button", { name: "문의하기", exact: true }).click();
  await page.getByLabel("이름 / 회사명").fill("Example Company");
  await page.getByLabel("회신 이메일").fill("test@example.com");
  await page.getByLabel("문의 유형").selectOption("detail");
  await page
    .getByLabel("문의 내용")
    .fill("We need a detail page for a new product.");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: "Contact", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Talk to us",
  });
  await expect(dialog.getByLabel("Name / Company")).toHaveValue(
    "Example Company",
  );
  await expect(dialog.getByLabel("Inquiry type")).toHaveValue("detail");
  expect(await dialog.innerText()).not.toMatch(/[가-힣]/);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await dialog.getByRole("button", { name: "Send inquiry", exact: true }).click();
  await expect(dialog).toContainText("Your inquiry has been received.");
  expect(sent[0]).toMatchObject({ email: "test@example.com", language: "en" });
});

test("English layout and language controls fit phones, tablets and desktop screens", async ({
  page,
}) => {
  await page.goto("/?lang=en");
  for (const width of [320, 375, 390, 680, 768, 900, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      `overflow at ${width}px`,
    ).toBe(true);
    const brand = await page.locator(".site-header .brand").boundingBox();
    const controls = await page.locator(".header-actions").boundingBox();
    expect(
      brand && controls && brand.x + brand.width <= controls.x,
      `header overlap at ${width}px`,
    ).toBe(true);
    await expect(
      page.getByRole("button", { name: "English", exact: true }),
    ).toBeVisible();
  }
});

test("visitors can inspect every one-page ad in order and page through each complete carousel", async ({
  page,
  isMobile,
}) => {
  const singles = JSON.parse(
    await readFile("src/onePageCampaigns.json", "utf8"),
  ) as { id: string }[];
  const rail = page.locator(".single-rail");
  await expect(rail.locator("li")).toHaveCount(30);
  const order = await rail
    .locator("img")
    .evaluateAll((images) =>
      images.map((image) =>
        (image as HTMLImageElement).src.replace(/^.*\/single\/|-sm\.webp$/g, ""),
      ),
    );
  expect(order).toEqual(singles.map((single) => single.id));
  await expect(page.locator(".single-rail + .rail-controls .rail-count")).toHaveText(
    "1 / 30",
  );
  await page.getByRole("button", { name: "다음 원페이지 광고" }).click();
  await expect(page.locator(".single-rail + .rail-controls .rail-count")).toHaveText(
    "2 / 30",
  );
  await expect
    .poll(() => rail.evaluate((list) => list.scrollLeft))
    .toBeGreaterThan(0);

  await page
    .getByRole("button", { name: "30장 한눈에 보기", exact: true })
    .click();
  await expect(page.locator(".single-grid li")).toHaveCount(30);
  const viewer = page.locator(".campaign-viewer");
  await page.locator(".single-grid button").last().click();
  await expect(viewer).toBeVisible();
  await expect(viewer.locator(".viewer-picture img")).toHaveAttribute(
    "src",
    `/images/campaigns/single/${singles[29].id}.webp`,
  );
  await expect(viewer.getByText("30 / 30", { exact: true })).toBeVisible();
  await expect(viewer.getByRole("button", { name: "다음 광고" })).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(viewer.getByText("29 / 30", { exact: true })).toBeVisible();
  await expect(viewer.locator(".viewer-picture img")).toHaveAttribute(
    "src",
    `/images/campaigns/single/${singles[28].id}.webp`,
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".single-grid button").last()).toBeFocused();
  await page.getByRole("button", { name: "넘겨보기로 돌아가기" }).click();
  await expect(page.locator(".single-grid")).toHaveCount(0);

  const campaigns = page.locator(".campaign-picker button");
  const series = JSON.parse(
    await readFile("src/campaigns.json", "utf8"),
  ) as { cards: number }[];
  await expect(campaigns).toHaveCount(12);
  expect(series).toHaveLength(12);
  const cards = page.locator(".series-rail");
  let total = 0;
  for (const campaign of await campaigns.all()) {
    const count = parseInt(
      (await campaign.locator(".card-total").innerText()).trim(),
      10,
    );
    await campaign.click();
    await expect(campaign).toHaveAttribute("aria-pressed", "true");
    await expect(cards.locator("li")).toHaveCount(count);
    const sources = await cards
      .locator("img")
      .evaluateAll((images) =>
        images.map((image) =>
          (image as HTMLImageElement).src.replace(/^.*\//, ""),
        ),
      );
    expect(sources).toEqual(
      Array.from({ length: count }, (_, index) => `${index + 1}.webp`),
    );
    // Desktop shows up to four cards side by side and counts the range.
    await expect(page.locator(".series-rail + .rail-controls .rail-count")).toHaveText(
      isMobile ? `1 / ${count}` : `1–${Math.min(4, count)} / ${count}`,
    );
    for (const image of await cards.locator("img").all()) {
      const ratio = await image.evaluate(async (img: HTMLImageElement) => {
        img.loading = "eager";
        await img.decode();
        return img.naturalWidth / img.naturalHeight;
      });
      expect(Math.abs(ratio - 0.8)).toBeLessThan(0.01);
    }
    const first = cards.locator("button").first();
    await first.click();
    await expect(
      viewer.getByRole("button", { name: "이전 카드" }),
    ).toBeDisabled();
    for (let card = 1; card <= count; card++) {
      await expect(
        viewer.getByText(`${card} / ${count}`, { exact: true }),
      ).toBeVisible();
      const image = viewer.locator(".viewer-picture img");
      await expect(image).toHaveAttribute(
        "src",
        new RegExp("/" + card + "\\.webp$"),
      );
      await expect
        .poll(() =>
          image.evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
          ),
        )
        .toBe(true);
      if (card < count)
        await viewer.getByRole("button", { name: "다음 카드" }).click();
    }
    total += count;
    await expect(
      viewer.getByRole("button", { name: "다음 카드" }),
    ).toBeDisabled();
    await page.keyboard.press("ArrowLeft");
    await expect(
      viewer.getByText(`${count - 1} / ${count}`, { exact: true }),
    ).toBeVisible();
    await viewer.getByRole("button", { name: "사례 닫기" }).click();
    await expect(first).toBeFocused();
  }
  expect(total).toBe(58);
  expect(total).toBe(series.reduce((sum, item) => sum + item.cards, 0));
});

test("the carousel rail moves with arrows, keys and swipes", async ({
  page,
  isMobile,
}) => {
  const rail = page.locator(".series-rail");
  const count = page.locator(".series-rail + .rail-controls .rail-count");
  await page
    .locator(".campaign-picker button")
    .filter({ hasText: "성형외과" })
    .click();
  // Desktop shows four cards side by side and counts the range on screen.
  const shown = (first: number) =>
    isMobile ? `${first} / 8` : `${first}–${first + 3} / 8`;
  await expect(count).toHaveText(shown(1));
  if (isMobile) {
    // A touch swipe scrolls the snap rail; the counter follows the scroll.
    const box = (await rail.boundingBox())!;
    const client = await page.context().newCDPSession(page);
    const y = box.y + Math.min(200, box.height / 2);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box.x + box.width - 30, y }],
    });
    for (let step = 1; step <= 8; step++)
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: box.x + box.width - 30 - step * 30, y }],
      });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(count).toHaveText("2 / 8");
  } else {
    await page.getByRole("button", { name: "캐러셀 다음 장" }).click();
    await expect(count).toHaveText(shown(2));
    await rail.focus();
    await page.keyboard.press("ArrowRight");
    await expect(count).toHaveText(shown(3));
    await page.keyboard.press("ArrowLeft");
    await expect(count).toHaveText(shown(2));
  }
  // Wide screens show the last cards together, so the end may come sooner.
  const next = page.getByRole("button", { name: "캐러셀 다음 장" });
  for (let card = 2; card < 8; card++) {
    if ((await next.getAttribute("aria-disabled")) === "true") break;
    await next.click();
  }
  await expect(count).toHaveText(isMobile ? "8 / 8" : "5–8 / 8");
  await expect(rail.locator("li").last()).toContainText("마지막 장 · 행동 유도");
  await expect(rail.locator("li").last()).toBeInViewport({ ratio: 0.9 });
  await expect(
    page.getByRole("button", { name: "캐러셀 다음 장" }),
  ).toBeDisabled();
  await page.locator(".campaign-picker button").first().click();
  await expect(count).toHaveText(isMobile ? "1 / 4" : "1–4 / 4");
});

test("the hero opens real finished ads and links distinguish formats", async ({
  page,
}, info) => {
  const order = await page
    .locator(".hero-ad img")
    .evaluateAll((images) =>
      images.map((image) =>
        (image as HTMLImageElement).src.replace(/^.*\/|(-sm)?\.webp$/g, ""),
      ),
    );
  expect(order).toEqual(["smart-tv", "running-shoe", "down-coat"]);
  await page
    .getByRole("button", { name: "러닝화 원페이지 광고 크게 보기" })
    .click();
  await expect(page.getByRole("dialog", { name: "러닝화" })).toBeVisible();
  await expect(
    page.getByRole("dialog").locator(".viewer-picture img"),
  ).toHaveAttribute("src", "/images/campaigns/single/running-shoe.webp");
  await page.keyboard.press("Escape");
  await expectStart(page, info.project.name, "원페이지 만들기", "create");
  await expectStart(page, info.project.name, "캐러셀 만들기", "carousel");
});

test("packaging ads have their own section with featured picks and the full archive", async ({
  page,
}, info) => {
  await page.locator(".format-links").getByRole("link", { name: /포장재 사례/ }).click();
  await expect(page).toHaveURL(/#packaging$/);
  const section = page.locator("#packaging");
  await expect(page.locator("#packaging-title")).toBeInViewport();
  await expect(section.locator(".packaging-rail > li")).toHaveCount(10);
  const picks = await section
    .locator(".packaging-rail .rail-foot small")
    .allInnerTexts();
  expect(new Set(picks.slice(0, 5)).size).toBe(5);
  await section
    .getByRole("button", { name: "크라프트 택배박스 이미지 크게 보기" })
    .click();
  const viewer = page.getByRole("dialog", { name: "크라프트 택배박스" });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByText("1 / 10")).toBeVisible();
  await viewer.getByRole("button", { name: "다음 광고" }).click();
  await expect(
    page.getByRole("dialog", { name: "브랜드 쇼핑백" }).getByText("2 / 10"),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await section.getByRole("button", { name: "다음 포장재 광고" }).click();
  await expect(section.locator(".rail-count")).toHaveText("2 / 10");
  await section.getByRole("button", { name: "60장 모두 보기" }).click();
  await expect(section.locator(".generated-showcase")).toBeVisible();
  await expect(section.locator(".gallery-total")).toContainText(
    "5개 포장재 카테고리",
  );
  await section.getByRole("button", { name: "넘겨보기로 돌아가기" }).click();
  await expect(section.locator(".packaging-rail > li")).toHaveCount(10);
  await expectStart(page, info.project.name, "포장재 광고 만들기", "create");
});

test("the aiadcast logo appears in its supplied colours on light and dark", async ({
  page,
}) => {
  const hero = page.locator(".product-signature img");
  await expect(hero).toHaveAttribute("alt", "aiadcast");
  await expect(hero).toHaveAttribute("src", "/images/aiadcast-logo-light.webp");
  expect(await hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1132);
  const ours = page.locator(".compare-card.is-ours .compare-logo");
  await ours.scrollIntoViewIfNeeded();
  await expect(ours).toHaveAttribute("src", "/images/aiadcast-logo-dark.webp");
  await expect(ours).toHaveAttribute("alt", "aiadcast");
  await expect
    .poll(() => ours.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(1132);
});

test("direct links open each format and English replaces the new copy", async ({
  page,
}) => {
  // Formats run one-page, packaging, carousel, detail, in the menu and the page.
  const order = await page
    .locator(".format-section, #detail")
    .evaluateAll((sections) => sections.map((section) => section.id));
  expect(order).toEqual(["onepage", "packaging", "carousel", "detail"]);
  expect(
    await page.locator(".format-links a").evaluateAll((links) =>
      links.map((link) => link.getAttribute("href")),
    ),
  ).toEqual(["#onepage", "#packaging", "#carousel", "#detail", "#shortform"]);
  expect(
    (await page.locator(".desktop-nav a").evaluateAll((links) =>
      links.map((link) => link.getAttribute("href")),
    )).slice(0, 4),
  ).toEqual(["#onepage", "#packaging", "#carousel", "#detail"]);
  for (const id of ["onepage", "carousel", "detail", "packaging"]) {
    await page.goto(`/#${id}`);
    await expect(page.locator(`#${id}-title`)).toBeInViewport();
  }
  await page.goto("/?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Turn your photos into ads.",
  );
  await expect(page.locator("#onepage-title")).toHaveText(
    "Everything in one image.",
  );
  await expect(page.locator("#carousel-title")).toHaveText(
    "Every swipe makes the case.",
  );
  await expect(page.locator("#detail-title")).toHaveText(
    "Read to the very end.",
  );
  await expect(page.locator("#packaging-title")).toHaveText(
    "From boxes to bottles.",
  );
  await expect(page.locator(".campaign-intro .studio-button")).toHaveText(
    /^Create an ad( in the app)?$/,
  );
  await page.getByRole("button", { name: "한국어" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "사진을 광고로 바꾸세요.",
  );
  const hangul = /[가-힣]/;
  await page.getByRole("button", { name: "English" }).click();
  for (const selector of [
    ".campaign-intro",
    ".format-head",
    ".rail-controls",
    ".hero-caption",
  ])
    for (const text of await page.locator(selector).allInnerTexts())
      expect(text, selector).not.toMatch(hangul);
});

test("the short-form agency section explains the 3331 month and is reached through the one consultation form", async ({
  page,
}) => {
  await expect(page.locator('.desktop-nav a[href="#shortform"]')).toHaveText("숏폼 대행");
  const section = page.locator("#shortform");
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("조회수보다,상담이 오는 릴스.");
  await expect(section.locator(".sf-bar span")).toHaveCount(10);
  await expect(section.locator(".sf-types li")).toHaveCount(4);
  await expect(section.locator(".sf-plan-quote")).toHaveText("상담 후 견적");
  await expect(section.getByRole("link", { name: "런칭 특가 진행 중" })).toHaveAttribute(
    "href",
    "#shortform-plan",
  );
  expect(await section.innerText()).not.toMatch(/만\s?원|₩/);
  // Personal branding kept to clinics and beauty for now: four fields, then six planning
  // examples, clearly marked as examples rather than client work.
  await expect(section.locator(".sf-pros-list > li")).toHaveCount(4);
  await expect(section.locator(".sf-pros-list")).toContainText("피부과 · 성형외과");
  expect(await section.innerText()).not.toMatch(/세무사|변호사|노무사|컨설턴트/);
  const examples = section.getByRole("list", { name: "업종별 릴스 기획 예시" });
  await expect(examples.locator(":scope > li")).toHaveCount(6);
  await expect(examples).toContainText("2030 피부과 시술, 7가지 비교");
  await expect(section.locator(".sf-case-note")).toContainText("실제 고객 영상이 아닙니다");
  // Every example phone shows its staged photo.
  const photos = examples.locator(".sf-phone-photo");
  await expect(photos).toHaveCount(6);
  for (const photo of await photos.all()) {
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);
  }
  // No separate door: the section has no consultation button of its own.
  await expect(section.getByRole("button", { name: /상담/ })).toHaveCount(0);
  expect(await section.innerText()).not.toContain("상담은 무료입니다");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(section.getByRole("heading", { level: 2 })).toHaveText(
    "Not more views.Reels that bring inquiries.",
  );
  expect(await section.innerText()).not.toMatch(/[가-힣]/);
});

test("detail pages: every full page loads, scroll on their own and pause", async ({
  page,
}, info) => {
  await expect(page.locator('.desktop-nav a[href="#detail"]')).toHaveText("상세페이지");
  await expect(page.locator('.format-links a[href="#detail"]')).toContainText("상세페이지 사례");
  const section = page.locator("#detail");
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator("#detail-title")).toHaveText("끝까지 읽히게 만듭니다.");
  const images = section.locator(".detail-screen img");
  await expect(images).toHaveCount(20);
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
  // Each page opens full size, in its original resolution, and pages turn.
  await section.getByRole("button", { name: /^화장품, .* 상세페이지 크게 보기$/ }).click();
  const viewer = page.getByRole("dialog", { name: "리에비뉴 콜라겐 리프트 퍼밍 크림" });
  await expect(viewer).toBeVisible();
  const full = viewer.locator(".detail-viewer-page img");
  await expect
    .poll(() => full.evaluate((element) => (element as HTMLImageElement).naturalWidth))
    .toBe(860);
  await viewer.getByRole("button", { name: "다음 상세페이지" }).click();
  await expect(
    page.getByRole("dialog", { name: "아리얼 엑스퍼트 펩타이드 콜라겐 레티놀 겔 마스크" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".detail-viewer")).toBeHidden();
  await expectStart(page, info.project.name, "상세페이지 만들기", "detail-page");
  // The test browser prefers reduced motion: the pages stay still and the
  // pause button, which would have nothing to stop, is hidden.
  await expect(section.getByRole("button", { name: "움직임 멈추기" })).toBeHidden();
});

test("detail pages move until the visitor pauses them", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await context.newPage();
  await page.goto("/#detail");
  const toggle = page.getByRole("button", { name: "움직임 멈추기" });
  await expect(toggle).toBeVisible();
  const state = () =>
    page.locator(".detail-screen img").first().evaluate((element) => getComputedStyle(element).animationPlayState);
  expect(await state()).toBe("running");
  await toggle.click();
  await expect(page.getByRole("button", { name: "다시 재생" })).toHaveAttribute("aria-pressed", "true");
  expect(await state()).toBe("paused");
  await context.close();
});

test("one-page motion: five ads, still with reduced motion, open one by one", async ({
  page,
}) => {
  const samples = JSON.parse(await readFile("src/motionSamples.json", "utf8")) as {
    id: string;
    title: [string, string];
  }[];
  expect(samples).toHaveLength(5);
  await page.goto("/#motion");
  const block = page.locator("#motion");
  await expect(page.locator("#motion-title")).toBeInViewport();
  await expect(block.locator(".sample-note")).toContainText("고객사 의뢰작이 아닙니다");
  // The test browser prefers reduced motion: finished frames, no clip loaded.
  await expect(block.locator(".motion-rail video")).toHaveCount(0);
  const stills = block.locator(".motion-rail img");
  await expect(stills).toHaveCount(samples.length);
  for (const still of await stills.all()) {
    await still.scrollIntoViewIfNeeded();
    await expect
      .poll(() => still.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBe(720);
  }
  const first = block.getByRole("button", {
    name: `${samples[0].title[0]} 모션 광고 크게 보기`,
    exact: true,
  });
  await first.click();
  const viewer = page.locator(".motion-viewer");
  await expect(viewer.locator("h2")).toHaveText(samples[0].title[0]);
  await viewer.getByRole("button", { name: "다음 모션 광고" }).click();
  await expect(viewer.locator("video")).toHaveAttribute(
    "src",
    `/images/motion/${samples[1].id}.mp4`,
  );
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(first).toBeFocused();
  await page.getByRole("button", { name: "English", exact: true }).click();
  expect(await block.innerText()).not.toMatch(/[가-힣]/);
  expect(await page.locator("#detail-motion").innerText()).not.toMatch(/[가-힣]/);
});

test("detail motion: every card opens its page at the moving scene", async ({ page }) => {
  await page.goto("/#detail");
  const cards = page.locator("#detail-motion .rail-card");
  await expect(cards).toHaveCount(14);
  const viewer = page.locator(".detail-viewer");
  for (const card of await cards.all()) {
    const still = await card.locator("img").getAttribute("src");
    await card.click();
    const clip = viewer.locator(`video[poster="${still}"]`);
    await expect(clip).toBeInViewport({ ratio: 0.5 });
    await expect(clip).toHaveAttribute("src", still!.replace(/\.webp$/, ".mp4"));
    // The product's own page is there below the clip.
    await expect(viewer.locator(".detail-viewer-page img").first()).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  }
  // Opened from this row, the viewer counts and turns through its 14 cards.
  await cards.nth(6).click();
  await expect(viewer.locator(".detail-viewer-bar p")).toContainText("7 / 14");
  await viewer.getByRole("button", { name: "다음 상세페이지" }).click();
  await expect(viewer.locator(".detail-viewer-bar p")).toContainText("8 / 14");
  await expect(viewer.locator("video")).toHaveAttribute("src", /bubblione\/motion\.mp4$/);
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  // From the wall a page opens as it was made: no clip, from its top.
  await page.getByRole("button", { name: /^세제, .* 상세페이지 크게 보기$/ }).click();
  await expect(viewer.locator(".detail-viewer-page img")).toBeVisible();
  await expect(viewer.locator("video")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^러닝화, .* 상세페이지 크게 보기$/ }).click();
  await expect
    .poll(() => viewer.locator(".detail-viewer-page").evaluate((list) => list.scrollTop))
    .toBe(0);
});

test("motion clips load and play only on screen, and pause", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await context.newPage();
  const requested = new Set<string>();
  page.on("request", (request) => {
    if (/\.mp4$/.test(request.url())) requested.add(request.url());
  });
  await page.goto("/");
  await expect(page.locator(".motion-rail video")).toHaveCount(19);
  expect(requested.size).toBe(0);
  for (const [id, pause] of [
    ["motion", "원페이지 모션 멈추기"],
    ["detail-motion", "상세페이지 모션 멈추기"],
  ]) {
    const clip = page.locator(`#${id} .motion-rail video`).first();
    await clip.scrollIntoViewIfNeeded();
    const isPaused = () => clip.evaluate((video: HTMLVideoElement) => video.paused);
    await expect.poll(isPaused).toBe(false);
    await page.getByRole("button", { name: pause }).click();
    await expect.poll(isPaused).toBe(true);
  }
  await context.close();
});

test("the made-to-order page lists four formats and opens the matching inquiry", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.getByRole("button", { name: "메뉴 열기" }).click();
  await page
    .getByRole("navigation", { name: isMobile ? "모바일 메뉴" : "주 메뉴" })
    .getByRole("link", { name: "주문제작" })
    .click();
  await expect(page).toHaveURL(/#custom$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("셀업랩스가 만들어 드립니다.");
  const cards = page.locator(".custom-card");
  await expect(cards.locator("h2")).toHaveText(["원페이지 이미지", "캐러셀", "상세페이지", "모션 8초 광고"]);
  // Launch offer: 20% off the three consultation formats, not the motion ad.
  await expect(page.locator(".custom-launch")).toContainText("선착순 10건 20% 할인");
  await expect(cards.nth(0).locator(".custom-now").first()).toHaveText(/26,400원/);
  await expect(cards.nth(0).locator(".custom-was").first()).toHaveText(/33,000원/);
  await expect(cards.nth(2).locator(".custom-now").last()).toHaveText(/396,000원/);
  await expect(cards.nth(3).locator(".custom-now")).toHaveCount(0);
  await expect(page.locator(".custom-promises li")).toHaveCount(3);
  await expect(page.locator(".custom-promises")).toContainText("시안 승인 전에는 전액 환불");
  await expect(cards.nth(3)).toContainText("49,500원");
  await expect(cards.locator(".custom-vat")).toHaveText(Array(4).fill(/^부가세 포함/));
  for (const [index, type] of ["onepage", "carousel", "detail", "motion"].entries())
    await expect(cards.nth(index).getByRole("link", { name: /바로 주문하기/ })).toHaveAttribute("href", `/order/?type=${type}`);
  await expect(page.locator("#campaigns, #faq")).toHaveCount(0);

  // One consultation button, at the end of the page.
  await expect(cards.getByRole("button", { name: "상담 문의하기" })).toHaveCount(0);
  await page.locator(".custom-end").getByRole("button", { name: "상담 문의하기" }).click();
  const form = page.getByRole("dialog");
  await expect(form.getByRole("combobox")).toHaveValue("service");
  await expect(form.getByRole("textbox", { name: /문의 내용/ })).toHaveValue(/^\[주문제작\]/);
  await page.keyboard.press("Escape");

  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(result.violations).toEqual([]);

  await page.goto("/#faq");
  await expect(page.locator(".custom-page")).toHaveCount(0);
  await expect(page.locator("#faq")).toBeVisible();
});
