import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";

/* Everything below the format examples, written the way a product page
   reads: one large line, one short line, the number that matters, one
   button. Each section answers one question a visitor actually has:
   is it worth it, how does it work, what does it cost, what about my
   doubts, where do I start, who is behind it.

   Prices and the credit rate match aiadcast's pricing table
   (src/pricing.ts in aiadcast-next): one image uses 5 credits, one second
   of motion 2. */

const IMAGE_CREDITS = 5;
const MOTION_CREDITS_PER_SECOND = 2;
const MOTION_SECONDS = 8;
const plans = [
  {
    id: "plus",
    name: ["플러스", "Plus"],
    credits: 100,
    monthly: 33900,
    annualMonthly: 25900,
  },
  {
    id: "business",
    name: ["비즈니스", "Business"],
    credits: 250,
    monthly: 79900,
    annualMonthly: 61900,
  },
  {
    id: "ultra",
    name: ["울트라", "Ultra"],
    credits: 500,
    monthly: 149900,
    annualMonthly: 116900,
  },
] as const;

const won = (value: number) => value.toLocaleString("ko-KR");
// Rounded to the nearest 10 won so "about" stays honest.
const perImage = (price: number, credits: number) =>
  Math.round(price / (credits / IMAGE_CREDITS) / 10) * 10;

// The outsourced figures are one public Kmong listing; update both together.
const OUTSOURCE_SOURCE = "https://kmong.com/gig/465345";

export function CompareSection() {
  const { t } = useI18n();
  const plusPerImage = won(perImage(plans[0].monthly, plans[0].credits));
  return (
    <section
      className="lean-section compare-section"
      id="compare"
      aria-labelledby="compare-title"
    >
      <div className="wrap">
        <h2 className="lean-title" id="compare-title">
          {t("디자이너는 3일.")}
          <br />
          <span>{t("직접 만들면 3분.")}</span>
        </h2>
        <div className="compare-pair">
          <div className="compare-card">
            <p className="compare-who">{t("디자이너 외주")}</p>
            <p className="compare-big">{t("3일")}</p>
            <p className="compare-small">{t("1장 20,000원")}</p>
          </div>
          <div className="compare-card is-ours">
            <p className="compare-who">
              <img
                className="compare-logo"
                src="/images/aiadcast-logo-dark.webp"
                alt="aiadcast"
                width="1132"
                height="179"
                loading="lazy"
              />
            </p>
            <p className="compare-big">{t("3분")}</p>
            <p className="compare-small">
              {t("1장 약 {price}원", { price: plusPerImage })}
            </p>
          </div>
        </div>
        <p className="lean-footnote">
          {t("외주는 크몽 SNS 이미지 1장, aiadcast는 플러스 요금제 기준.")}{" "}
          <a href={OUTSOURCE_SOURCE} target="_blank" rel="noopener noreferrer">
            {t("출처")}
          </a>
        </p>
      </div>
    </section>
  );
}

/* How it works: three steps. The first screen already plays them out with
   a real photo, so this section only names them. */
export function HowSection() {
  const { t } = useI18n();
  const steps = [
    {
      title: t("사진 올리기"),
      detail: t("상품 사진 한 장과 짧은 설명이면 됩니다."),
    },
    {
      title: t("형식 고르기"),
      detail: t("원페이지, 캐러셀, 상세페이지 중에서 고릅니다."),
    },
    {
      title: t("3분 뒤 완성"),
      detail: t("문구, 배치, 구매 안내까지 갖춘 광고가 나옵니다."),
    },
  ];
  return (
    <section
      className="lean-section how-section"
      id="how"
      aria-labelledby="how-title"
    >
      <div className="wrap">
        <h2 className="lean-title" id="how-title">
          {t("사진 한 장이면")}
          <br />
          <span>{t("충분해요.")}</span>
        </h2>
        <ol className="how-steps">
          {steps.map((item, index) => (
            <li key={item.title}>
              <span className="how-number" aria-hidden="true">
                {index + 1}
              </span>
              <span className="how-text">
                <strong>{item.title}</strong>
                <small>{item.detail}</small>
              </span>
            </li>
          ))}
        </ol>
        <p className="lean-line">
          {t(
            "인스타그램 · 스마트스토어 · 블로그 · 릴스 · 제안서에 바로 쓰세요.",
          )}
        </p>
      </div>
    </section>
  );
}

export function PricingSection() {
  const { t, language } = useI18n();
  const [annual, setAnnual] = useState(false);
  const name = (pair: readonly [string, string]) =>
    language === "en" ? pair[1] : pair[0];
  return (
    <section
      className="lean-section pricing-section"
      id="pricing"
      aria-labelledby="pricing-title"
    >
      <div className="wrap">
        <p className="price-kind">{t("aiadcast로 직접 만들 때 요금")}</p>
        <h2 className="lean-title" id="pricing-title">
          {t("필요한 만큼만.")}
        </h2>
        <dl className="credit-rates">
          <div>
            <dt>{t("이미지 1장")}</dt>
            <dd>{t("{credits}크레딧", { credits: String(IMAGE_CREDITS) })}</dd>
          </div>
          <div>
            <dt>
              {t("모션 {seconds}초", { seconds: String(MOTION_SECONDS) })}
              <small>{t("출시 예정")}</small>
            </dt>
            <dd>
              {t("{credits}크레딧", {
                credits: String(MOTION_SECONDS * MOTION_CREDITS_PER_SECOND),
              })}
            </dd>
          </div>
        </dl>
        <div
          className="billing-switch"
          role="group"
          aria-label={t("결제 주기")}
        >
          <button
            type="button"
            aria-pressed={!annual}
            onClick={() => setAnnual(false)}
          >
            {t("월간")}
          </button>
          <button
            type="button"
            aria-pressed={annual}
            onClick={() => setAnnual(true)}
          >
            {t("연간")}
          </button>
        </div>
        <ul className="plan-list">
          {plans.map((plan) => {
            const monthly = annual ? plan.annualMonthly : plan.monthly;
            return (
              <li className="plan-card" key={plan.id}>
                <h3>{name(plan.name)}</h3>
                <p className="plan-price">
                  <strong>{won(monthly)}</strong>
                  {t("원 / 월")}
                </p>
                <p className="plan-credits">
                  {t(annual ? "매월 {credits}크레딧" : "{credits}크레딧", {
                    credits: String(plan.credits),
                  })}
                </p>
                <p className="plan-images">
                  {t("이미지 {images}장 · 1장 약 {price}원", {
                    images: String(plan.credits / IMAGE_CREDITS),
                    price: won(perImage(monthly, plan.credits)),
                  })}
                </p>
                {annual && (
                  <p className="plan-billing">
                    {t("연 {total}원 결제", {
                      total: won(plan.annualMonthly * 12),
                    })}
                  </p>
                )}
                <a
                  className="plan-button"
                  href={company.studioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("{plan} 시작하기", { plan: name(plan.name) })}
                >
                  {t("시작하기")}
                </a>
              </li>
            );
          })}
        </ul>
        <div className="plan-card order-card">
          <h3>{t("제작이 필요하면, 맡기세요.")}</h3>
          <p className="plan-price">
            <strong>49,500</strong>
            {t("원 / 1편")}
          </p>
          <p className="plan-images">
            {t("8초 광고 영상을 셀업랩스가 만들어 드립니다.")}
          </p>
          <a className="plan-button order-button" href="/order/">
            {t("제작 맡기기")}
          </a>
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useI18n();
  // Google Play once the upgraded app is released, the web studio until then.
  const startUrl = company.playUrl ?? company.studioUrl;
  return (
    <section
      className="lean-section final-cta"
      id="get-app"
      aria-labelledby="final-title"
    >
      <div className="wrap">
        <h2 className="lean-title" id="final-title">
          {t("다음 광고는,")}
          <br />
          <span>{t("당신의 상품입니다.")}</span>
        </h2>
        <a
          className="final-button"
          href={startUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {company.playUrl ? t("Google Play에서 설치") : t("지금 광고 만들기")}
          <ArrowUpRight size={18} aria-hidden="true" />
        </a>
        <p className="lean-footnote">
          {company.playUrl
            ? t("아이폰과 PC는 웹에서 이용할 수 있어요.")
            : t("웹에서 바로 · Google Play 출시 예정 · iOS 준비 중")}
        </p>
      </div>
    </section>
  );
}

/* The page's last word: what SellUp Labs makes, in one line, the two
   doors (every inquiry, or the short-form consultation), and the company's
   credentials set small underneath as a quiet signature rather than a
   headline. */
const closingFormats = [
  { label: "원페이지", href: "#onepage" },
  { label: "포장재", href: "#packaging" },
  { label: "캐러셀", href: "#carousel" },
  { label: "상세페이지", href: "#detail" },
  { label: "숏폼 대행", href: "#shortform" },
];

export function CompanySection({
  onContact,
}: {
  onContact: () => void;
}) {
  const { t } = useI18n();
  return (
    <section
      className="lean-section company-section"
      id="about"
      aria-labelledby="about-title"
    >
      <div className="wrap">
        <h2 className="lean-title closing-title" id="about-title">
          {t("광고 이미지부터 숏폼까지,")}
          <br />
          <span>{t("셀업랩스가 만듭니다.")}</span>
        </h2>
        <ul className="closing-formats" aria-label={t("셀업랩스가 만드는 것")}>
          {closingFormats.map((item) => (
            <li key={item.href}>
              <a href={item.href}>{t(item.label)}</a>
            </li>
          ))}
        </ul>
        <div className="closing-actions">
          <button
            type="button"
            className="sf-button company-contact"
            onClick={onContact}
          >
            {t("상담 문의하기")}
            <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </div>
        <ul className="closing-facts" id="technology">
          <li>
            <strong>{t("벤처기업 확인")}</strong>
            <span>{t("혁신성장유형")}</span>
          </li>
          <li>
            <strong>{t("특허 1건 출원")}</strong>
            <span>{company.patent}</span>
          </li>
          <li>
            <strong>{t("연구개발전담부서")}</strong>
            <span>{t("운영 중")}</span>
          </li>
        </ul>
      </div>
    </section>
  );
}
