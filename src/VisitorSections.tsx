import { ArrowUpRight } from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";
import { BuyCredits, StartButton, StartHint, StartLabel } from "./start";
import { formats, LAUNCH, launchPrice } from "./customFormats";

/* Everything below the format examples, written the way a product page
   reads: one large line, one short line, the number that matters, one
   button. Each section answers one question a visitor actually has:
   is it worth it, how does it work, what does it cost, what about my
   doubts, where do I start, who is behind it.

   Prices match the app's Google Play products, and the credit rate its
   pricing table (src/pricing.ts in aiadcast-next): one image uses 5 credits, one second
   of motion 2. */

const IMAGE_CREDITS = 5;
const MOTION_CREDITS_PER_SECOND = 2;
const MOTION_SECONDS = 8;
// What the Android app sells: three monthly plans (Play Console plan_basic,
// plan_business, plan_ultra) and one one-time pack (topup_100).
const offers = [
  { name: "베이직", monthly: true, credits: 100, price: 39800 },
  { name: "비즈니스", monthly: true, credits: 250, price: 89500 },
  { name: "울트라", monthly: true, credits: 500, price: 159000 },
  { name: "1회 결제", monthly: false, credits: 100, price: 41900 },
] as const;
const basic = offers[0];

const won = (value: number) => value.toLocaleString("ko-KR");
const perImage = (price: number, credits: number) =>
  price / (credits / IMAGE_CREDITS);

// The headline price, always shown as the Basic plan's.
const basicPerImage = won(perImage(basic.price, basic.credits));

// The outsourced figures are one public Kmong listing; update both together.
const OUTSOURCE_SOURCE = "https://kmong.com/gig/465345";

export function CompareSection() {
  const { t } = useI18n();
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
              {t("1장 {price}원", { price: basicPerImage })}
              <small>{t("월 베이직 기준")}</small>
            </p>
          </div>
        </div>
        <p className="lean-footnote">
          {t("외주는 크몽 SNS 이미지 1장, aiadcast는 월 베이직(39,800원에 20장) 기준.")}{" "}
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
  const { t } = useI18n();
  return (
    <section
      className="lean-section pricing-section"
      id="pricing"
      aria-labelledby="pricing-title"
    >
      <div className="wrap">
        <p className="price-kind">
          {t("aiadcast로 직접 만들 때 요금")
            .split("aiadcast")
            .flatMap((part, index) => [
              ...(index
                ? [
                    <img
                      key="logo"
                      className="price-kind-logo"
                      src="/images/aiadcast-logo-light.webp"
                      alt="aiadcast"
                      width="1132"
                      height="179"
                      loading="lazy"
                    />,
                  ]
                : []),
              part,
            ])}
        </p>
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
            </dt>
            <dd>
              {t("{credits}크레딧", {
                credits: String(MOTION_SECONDS * MOTION_CREDITS_PER_SECOND),
              })}
            </dd>
          </div>
        </dl>
        <ul className="plan-list">
          {offers.map((offer) => (
            <li className="plan-card" key={offer.name}>
              <h3>
                {t(offer.name)}
                {offer.monthly && <small>{t("곧 출시")}</small>}
              </h3>
              <p className="plan-price">
                <strong>{won(offer.price)}</strong>
                {t(offer.monthly ? "원 / 월" : "원")}
              </p>
              <p className="plan-images">
                {t(offer.monthly ? "매월 {credits}크레딧" : "{credits}크레딧", {
                  credits: String(offer.credits),
                })}
                <br />
                {t("이미지 {images}장", {
                  images: String(offer.credits / IMAGE_CREDITS),
                })}
                <br />
                {t("1장 {price}원", {
                  price: won(perImage(offer.price, offer.credits)),
                })}
              </p>
            </li>
          ))}
        </ul>
        <BuyCredits className="plan-button credit-button" />
        <p className="lean-footnote">
          {t("부가세 포함. 월 요금제는 매월 자동 결제되며, 곧 나올 새 앱 버전부터 살 수 있습니다. 앱에서 산 크레딧은 같은 계정으로 PC와 아이폰 웹에서도 쓸 수 있습니다.")}
        </p>
      </div>
    </section>
  );
}

/* Right under the app's prices: what SellUp Labs makes for you instead,
   leading to the made-to-order page with every package and price. */
export function MadeToOrderSection() {
  const { t } = useI18n();
  const won = (price: number) => t("{price}원", { price: price.toLocaleString("ko-KR") });
  return (
    <section className="lean-section made-section" id="made-to-order" aria-labelledby="made-title">
      <div className="wrap">
        <p className="made-kicker">{t("셀업랩스 주문제작")}</p>
        <h2 className="lean-title is-small" id="made-title">
          {t("만들 시간이 없다면, 맡기세요.")}
        </h2>
        <p className="lean-line made-lead">
          {t("상품 사진만 보내 주시면 셀업랩스가 만들어 드려요. 시안을 먼저 확인하고, 승인 전에는 전액 환불돼요.")}
        </p>
        {LAUNCH && (
          <p className="made-launch">
            {t("런칭 특가 · 선착순 {orders}건 {rate}% 할인", {
              orders: String(LAUNCH.orders),
              rate: String(LAUNCH.rate * 100),
            })}
          </p>
        )}
        <ul className="made-list">
          {formats.map((format) => {
            const from = Math.min(...format.packs.map((pack) => pack.price));
            return (
              <li key={format.id}>
                <a className="made-card" href="#custom">
                  <span className="made-visual">
                    <img src={format.image} alt="" width="800" height="1000" loading="lazy" />
                  </span>
                  <span className="made-name">{t(format.name)}</span>
                  <span className="made-summary">{t(format.summary)}</span>
                  <span className="made-price">
                    {LAUNCH && format.id !== "motion" ? (
                      <>
                        <s>
                          <span className="sr-only">{t("정가")} </span>
                          {won(from)}
                        </s>{" "}
                        <strong>
                          <span className="sr-only">{t("런칭 특가")} </span>
                          {t("{price}부터", { price: won(launchPrice(from)) })}
                        </strong>
                      </>
                    ) : (
                      <strong>{t("{price}부터", { price: won(from) })}</strong>
                    )}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
        <a className="made-button" href="#custom">
          {t("주문제작 가격 보기")}
          <ArrowUpRight size={17} aria-hidden="true" />
        </a>
        <p className="made-note">{t("모든 가격은 부가세 포함이에요.")}</p>
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useI18n();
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
        <StartButton className="final-button">
          <StartLabel />
          <ArrowUpRight size={18} aria-hidden="true" />
        </StartButton>
        <StartHint />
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
