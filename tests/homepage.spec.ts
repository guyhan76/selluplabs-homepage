import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { generatedCategories, allExamples } from "../src/generatedExamples";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import jsQR from "jsqr";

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
    "광고부터 여러 장의 캐러셀까지 만듭니다",
  );
  // The heading stays on one line on every tested screen.
  const heading = await page
    .getByRole("heading", { level: 1 })
    .evaluate((element) => {
      const style = getComputedStyle(element);
      return element.getBoundingClientRect().height / parseFloat(style.lineHeight);
    });
  expect(heading).toBeLessThan(1.5);
  await expect(page.locator(".campaign-description")).toBeInViewport();
  await expect(
    page.getByRole("link", { name: "광고 만들기", exact: true }),
  ).toBeInViewport();
  await expect(page.locator("footer")).toContainText("셀업랩스 주식회사");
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
  await expect(
    dialog.getByRole("link", { name: "내 상품도 aiadcast로 만들어보기" }),
  ).toHaveAttribute("href", /play.google.com/);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("six use-case previews switch channels and products with accessible keyboard controls", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const applications = page.locator("#applications");
  for (const name of [
    "기업 홍보",
    "명함",
    "블로그",
    "릴스·스토리",
    "상품 상세",
    "매장·전시",
  ]) {
    const tab = applications.getByRole("tab", { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    const panel = applications.getByRole("tabpanel");
    await expect(
      panel.getByRole("link", { name: "내 상품으로 시작하기" }),
    ).toHaveAttribute(
      "href",
      "https://play.google.com/store/apps/details?id=kr.co.beehivecorp.aiadcast",
    );
    await applications
      .getByRole("combobox", { name: "활용 예시 상품 선택" })
      .selectOption("2");
    await expect(panel.locator(".application-product-image")).toHaveAttribute(
      "src",
      "/images/examples/previews/container-1.webp",
    );
    const img = panel.locator(".application-product-image");
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        img.evaluate(
          (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
        ),
      )
      .toBe(true);
    await expect(panel.locator("figcaption")).toContainText("재구성했습니다");
    const accessibility = await new AxeBuilder({ page })
      .include("#applications")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(accessibility.violations, name).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  }
  const first = applications.getByRole("tab", {
    name: "기업 홍보",
    exact: true,
  });
  await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    applications.getByRole("tab", { name: "명함", exact: true }),
  ).toBeFocused();
  await expect(
    applications.getByRole("tab", { name: "명함", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(
    applications.getByRole("tab", { name: "매장·전시", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await applications
    .getByRole("tab", { name: "릴스·스토리", exact: true })
    .click();
  await expect(applications.locator(".application-note")).toContainText(
    "aiadcast는 이미지를 생성합니다",
  );
});

test("installation links and desktop QR point to the official app without free-service claims", async ({
  page,
  isMobile,
}) => {
  const install = page.locator("#get-app");
  await expect(
    install.getByRole("link", {
      name: "Google Play에서 aiadcast 설치",
      exact: true,
    }),
  ).toHaveAttribute(
    "href",
    "https://play.google.com/store/apps/details?id=kr.co.beehivecorp.aiadcast",
  );
  await expect(install).toContainText("이용권과 요금은 앱에서 확인");
  if (!isMobile) {
    const qr = install.getByRole("img", {
      name: "Google Play aiadcast 설치 페이지 QR코드",
    });
    await qr.scrollIntoViewIfNeeded();
    const pixels = await sharp(await qr.screenshot())
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const decoded = jsQR(
      new Uint8ClampedArray(pixels.data),
      pixels.info.width,
      pixels.info.height,
    );
    expect(decoded?.data).toBe(
      "https://play.google.com/store/apps/details?id=kr.co.beehivecorp.aiadcast",
    );
    await expect(
      install.getByRole("img", {
        name: "Google Play aiadcast 설치 페이지 QR코드",
      }),
    ).toBeVisible();
    await expect(
      install.getByRole("link", {
        name: "QR코드 대신 Google Play 설치 페이지 열기",
      }),
    ).toHaveAttribute(
      "href",
      "https://play.google.com/store/apps/details?id=kr.co.beehivecorp.aiadcast",
    );
  }
});

test("app dialog has a real screenshot and the confirmed Google Play link", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "모바일 앱 살펴보기", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "aiadcast 모바일 앱" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "Google Play에서 보기" }),
  ).toHaveAttribute(
    "href",
    "https://play.google.com/store/apps/details?id=kr.co.beehivecorp.aiadcast",
  );
  expect(
    await dialog
      .locator("img")
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
});

test("contact form validates input, copies the inquiry, and clearly identifies email handoff", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "문의하기", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "서비스 도입·협업 문의" });
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("button", { name: "이메일로 문의하기", exact: true })
    .click();
  expect(
    await dialog
      .locator("form")
      .evaluate((form: HTMLFormElement) => form.checkValidity()),
  ).toBe(false);
  await dialog.getByLabel("이름 / 회사명").fill("브라우저 검증 회사");
  await dialog.getByLabel("회신 이메일").fill("tester@example.com");
  await dialog
    .getByLabel("문의 유형")
    .selectOption({ label: "비즈니스·기술 협력" });
  await dialog
    .getByLabel("문의 내용")
    .fill("자동 검증용 문의 내용입니다. 이메일은 발송하지 않습니다.");
  expect(
    await dialog
      .locator("form")
      .evaluate((form: HTMLFormElement) => form.checkValidity()),
  ).toBe(true);
  await dialog.getByRole("button", { name: "내용 복사", exact: true }).click();
  await expect(dialog.getByRole("status")).toContainText(
    "문의 내용을 복사했습니다",
  );
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("selluplabs@gmail.com");
  expect(copied).toContain("브라우저 검증 회사");
  expect(copied).toContain("비즈니스·기술 협력");
  await expect(dialog.locator(".form-note")).toContainText(
    "기기의 이메일 앱이 열립니다",
  );
  await expect(
    dialog.getByRole("link", { name: "selluplabs@gmail.com" }),
  ).toHaveAttribute("href", "mailto:selluplabs@gmail.com");
  await dialog.getByRole("button", { name: "문의 창 닫기" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "문의하기", exact: true }),
  ).toBeFocused();
});

test("FAQ answers expand and collapse and navigation reaches the right section", async ({
  page,
  isMobile,
}) => {
  const button = page.getByRole("button", { name: /어떤 이미지 비율로/ });
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#faq-answer-2")).toContainText("스토리 9:16");
  await button.click();
  await expect(page.locator("#faq-answer-2")).toBeHidden();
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
  const address = "서울특별시 마포구 양화로 176 B2001-30호";
  await expect(page.locator("#about")).toContainText(address);
  await expect(page.locator("#contact address")).toHaveText(address);
  await expect(page.locator("footer")).toContainText(address);
  await expect(page.locator(".experience strong")).toHaveText("AI");
  await expect(page.locator("#about")).not.toContainText("26");
  await expect(page.locator("#about")).not.toContainText("포장 산업");
  await expect(page.locator("#about a[href='tel:+821056356211']")).toHaveText(
    "+82 10-5635-6211",
  );
  await expect(
    page.locator("#about a[href='mailto:selluplabs@gmail.com']"),
  ).toHaveText("selluplabs@gmail.com");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#about")).toContainText(
    "B2001-30, 176 Yanghwa-ro, Mapo-gu, Seoul, Republic of Korea",
  );
  await expect(page.locator("#about")).toContainText(
    "Patent-pending technology · Dedicated R&D department",
  );
  await expect(page.locator("#about")).not.toContainText("packaging");
  await expect(page.locator("#contact address")).toContainText("B2001-30");
  await expect(page.locator("footer")).toContainText("176 Yanghwa-ro");
  await expect(page.locator("#contact a[href='tel:+821056356211']")).toHaveText(
    "+82 10-5635-6211",
  );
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

test("English gallery, use cases, FAQ and app introduction are translated and functional", async ({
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
  const labels = [
    "Company promotion",
    "Business cards",
    "Blog",
    "Reels & Stories",
    "Product pages",
    "Stores & exhibitions",
  ];
  for (const label of labels) {
    await page.getByRole("tab", { name: label, exact: true }).click();
    await page
      .getByRole("combobox", { name: "Choose a product for the preview" })
      .selectOption("2");
    expect(await page.locator("#application-panel").innerText()).not.toMatch(
      /[가-힣]/,
    );
    await expect(page.locator("#application-panel img")).toHaveAttribute(
      "src",
      /container-1/,
    );
  }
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

test("English contact form retains draft details and copies a localized inquiry", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "문의하기", exact: true }).click();
  await page.getByLabel("이름 / 회사명").fill("Example Company");
  await page.getByLabel("회신 이메일").fill("test@example.com");
  await page.getByLabel("문의 유형").selectOption("partnership");
  await page
    .getByLabel("문의 내용")
    .fill("We would like to discuss a technology partnership.");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByRole("button", { name: "Contact", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Service & partnership inquiries",
  });
  await expect(dialog.getByLabel("Name / Company")).toHaveValue(
    "Example Company",
  );
  await expect(dialog.getByLabel("Inquiry type")).toHaveValue("partnership");
  await dialog
    .getByRole("button", { name: "Copy message", exact: true })
    .click();
  await expect(dialog.getByRole("status")).toContainText(
    "Your inquiry has been copied",
  );
  const body = await page.evaluate(() => navigator.clipboard.readText());
  expect(body).toContain("Inquiry type: Business / technology partnership");
  expect(body).toContain("Reply email: test@example.com");
  expect(body).toContain("selluplabs@gmail.com");
  expect(body).not.toMatch(/[가-힣]/);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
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
    await expect(page.locator(".series-rail + .rail-controls .rail-count")).toHaveText(
      `1 / ${count}`,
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
  await expect(count).toHaveText("1 / 8");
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
    await expect(count).toHaveText("2 / 8");
    await rail.focus();
    await page.keyboard.press("ArrowRight");
    await expect(count).toHaveText("3 / 8");
    await page.keyboard.press("ArrowLeft");
    await expect(count).toHaveText("2 / 8");
  }
  // Wide screens show the last cards together, so the end may come sooner.
  const next = page.getByRole("button", { name: "캐러셀 다음 장" });
  for (let card = 2; card < 8; card++) {
    if ((await next.getAttribute("aria-disabled")) === "true") break;
    await next.click();
  }
  await expect(count).toHaveText("8 / 8");
  await expect(rail.locator("li").last()).toContainText("마지막 장 · 행동 유도");
  await expect(rail.locator("li").last()).toBeInViewport({ ratio: 0.9 });
  await expect(
    page.getByRole("button", { name: "캐러셀 다음 장" }),
  ).toBeDisabled();
  await page.locator(".campaign-picker button").first().click();
  await expect(count).toHaveText("1 / 4");
});

test("the hero opens real finished ads and links distinguish formats", async ({
  page,
}) => {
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
  await expect(
    page.getByRole("link", { name: "광고 만들기", exact: true }),
  ).toHaveAttribute("href", "https://aiadcast-next.onrender.com/");
  await expect(
    page.getByRole("link", { name: "원페이지 만들기", exact: true }),
  ).toHaveAttribute("href", "https://aiadcast-next.onrender.com/#create");
  await expect(
    page.getByRole("link", { name: "캐러셀 만들기", exact: true }),
  ).toHaveAttribute("href", "https://aiadcast-next.onrender.com/#carousel");
});

test("packaging ads have their own section with featured picks and the full archive", async ({
  page,
}) => {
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
  await expect(
    page.getByRole("link", { name: "포장재 광고 만들기", exact: true }),
  ).toHaveAttribute("href", "https://aiadcast-next.onrender.com/#create");
});

test("the packaging stage turns a 3D model and pairs it with the real ad", async ({
  page,
}) => {
  await page.goto("/#packaging");
  const stage = page.getByRole("group", { name: "포장재 3D 미리보기" });
  await stage.scrollIntoViewIfNeeded();
  // three.js loads on demand; without WebGL the ad image stands in.
  await expect(stage).toHaveAttribute("data-status", /ready|failed/, {
    timeout: 20000,
  });
  const kinds = stage.getByRole("group", { name: "포장재 종류 선택" });
  await expect(kinds.getByRole("button")).toHaveCount(5);
  await expect(kinds.getByRole("button", { name: "박스" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await kinds.getByRole("button", { name: "쇼핑백" }).click();
  await expect(kinds.getByRole("button", { name: "쇼핑백" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  if ((await stage.getAttribute("data-status")) === "ready")
    await expect(stage.locator("canvas")).toHaveAccessibleName(
      "쇼핑백 3D 모형. 드래그해서 돌려볼 수 있습니다.",
    );
  await stage.getByRole("button", { name: "브랜드 쇼핑백 광고 보기" }).click();
  await expect(page.getByRole("dialog", { name: "브랜드 쇼핑백" })).toBeVisible();
  await page.keyboard.press("Escape");
});

test("direct links open each format and English replaces the new copy", async ({
  page,
}) => {
  for (const id of ["onepage", "carousel", "packaging"]) {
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
  await expect(page.locator("#packaging-title")).toHaveText(
    "From boxes to bottles.",
  );
  await expect(
    page.getByRole("link", { name: "Create an ad", exact: true }),
  ).toBeVisible();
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
