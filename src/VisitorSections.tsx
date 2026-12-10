import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";

/* Everything below the packaging examples, written the way a product page
   reads: one large line, one short line, the number that matters, one
   button. Each section answers one question a visitor actually has:
   is it worth it, how does it work, what does it cost, what about my
   doubts, where do I start, who is behind it.

   Prices and the credit rate match aiadcast's pricing table
   (src/pricing.ts in aiadcast-next): one image uses 5 credits. */

const IMAGE_CREDITS = 5;
const plans = [
  { id: "plus", name: ["플러스", "Plus"], credits: 100, monthly: 33900, annualMonthly: 25900 },
  { id: "business", name: ["비즈니스", "Business"], credits: 250, monthly: 79900, annualMonthly: 61900 },
  { id: "ultra", name: ["울트라", "Ultra"], credits: 500, monthly: 149900, annualMonthly: 116900 },
] as const;

const won = (value: number) => value.toLocaleString("ko-KR");
// Rounded to the nearest 10 won so "about" stays honest.
const perImage = (price: number, credits: number) =>
  Math.round(price / (credits / IMAGE_CREDITS) / 10) * 10;

// The outsourced figures are one public Kmong listing; update both together.
const OUTSOURCE_SOURCE = "https://kmong.com/gig/635586";

export function CompareSection() {
  const { t } = useI18n();
  const plusPerImage = won(perImage(plans[0].monthly, plans[0].credits));
  return (
    <section className="lean-section compare-section" id="compare" aria-labelledby="compare-title">
      <div className="wrap">
        <h2 className="lean-title" id="compare-title">
          {t("맡기면 2일.")}
          <br />
          <span>{t("aiadcast는 3분.")}</span>
        </h2>
        <div className="compare-pair">
          <div className="compare-card">
            <p className="compare-who">{t("디자이너 외주")}</p>
            <p className="compare-big">{t("2일")}</p>
            <p className="compare-small">{t("1장 18,000원")}</p>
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
            <p className="compare-small">{t("1장 약 {price}원", { price: plusPerImage })}</p>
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

/* How it works, told by the product itself: the section pins while the
   visitor scrolls, and the same running-shoe photo is chosen, framed and
   turned into the finished ad it really became. Without motion (or with
   reduced motion) it is a plain section showing the finished state. */
const howPhoto = "/images/campaigns/single/running-shoe-source.webp";
const howAd = "/images/campaigns/single/running-shoe.webp";

function usePinnedProgress() {
  const track = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [step, setStep] = useState(2);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const element = track.current;
    if (!element) return;
    setPinned(true);
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const room = box.height - window.innerHeight;
      const progress = room > 0 ? Math.min(1, Math.max(0, -box.top / room)) : 1;
      // The ad is drawn in over the last stretch of the scroll.
      const reveal = Math.min(1, Math.max(0, (progress - 0.58) / 0.3));
      element.style.setProperty("--how-progress", progress.toFixed(4));
      element.style.setProperty("--how-reveal", reveal.toFixed(4));
      setStep(progress < 0.3 ? 0 : progress < 0.58 ? 1 : 2);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return { track, pinned, step };
}

export function HowSection() {
  const { t } = useI18n();
  const { track, pinned, step } = usePinnedProgress();
  const steps = [
    { title: t("사진 올리기"), detail: t("상품 사진 한 장과 짧은 설명이면 됩니다.") },
    { title: t("원페이지·캐러셀 선택"), detail: t("한 장짜리 광고인지, 넘겨보는 캐러셀인지 고릅니다.") },
    { title: t("3분 뒤 완성"), detail: t("문구, 배치, 구매 안내까지 갖춘 광고가 나옵니다.") },
  ];
  return (
    <section
      className={"lean-section how-section" + (pinned ? " is-pinned" : "")}
      id="how"
      aria-labelledby="how-title"
    >
      <div className="how-track" ref={track} data-step={step}>
        <div className="how-sticky wrap">
          <div className="how-copy">
            <h2 className="lean-title" id="how-title">
              {t("사진 한 장이면")}
              <br />
              <span>{t("충분해요.")}</span>
            </h2>
            <ol className="how-steps">
              {steps.map((item, index) => (
                <li key={item.title} className={index <= step ? "is-on" : undefined} aria-current={index === step ? "step" : undefined}>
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
          </div>
          <figure className="how-visual">
            <div className="how-device">
              <img className="how-photo" src={howPhoto} alt={t("광고로 만들기 전의 러닝화 원본 사진")} width="483" height="592" loading="lazy" decoding="async" />
              <span className="how-formats" aria-hidden="true">
                <span className="is-picked">{t("원페이지")} <small>9:16</small></span>
                <span>{t("캐러셀")} <small>4:5</small></span>
              </span>
              <span className="how-ad">
                <img src={howAd} alt={t("같은 사진으로 완성한 러닝화 원페이지 광고")} width="1080" height="1920" loading="lazy" decoding="async" />
              </span>
              <span className="how-scan" aria-hidden="true" />
            </div>
            <figcaption>{t("실제 원본 사진과 aiadcast가 만든 광고입니다.")}</figcaption>
          </figure>
        </div>
      </div>
      <p className="lean-line wrap">
        {t("인스타그램 · 스마트스토어 · 블로그 · 릴스 · 제안서에 바로 쓰세요.")}
      </p>
    </section>
  );
}

export function PricingSection() {
  const { t, language } = useI18n();
  const [annual, setAnnual] = useState(false);
  const name = (pair: readonly [string, string]) => (language === "en" ? pair[1] : pair[0]);
  return (
    <section className="lean-section pricing-section" id="pricing" aria-labelledby="pricing-title">
      <div className="wrap">
        <h2 className="lean-title" id="pricing-title">
          {t("필요한 만큼만.")}
        </h2>
        <p className="lean-line">{t("이미지 1장에 {credits}크레딧", { credits: String(IMAGE_CREDITS) })}</p>
        <div className="billing-switch" role="group" aria-label={t("결제 주기")}>
          <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>
            {t("월간")}
          </button>
          <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>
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
                <p className="plan-images">
                  {t("이미지 {images}장 · 1장 약 {price}원", {
                    images: String(plan.credits / IMAGE_CREDITS),
                    price: won(perImage(monthly, plan.credits)),
                  })}
                </p>
                {annual && (
                  <p className="plan-billing">
                    {t("연 {total}원 결제", { total: won(plan.annualMonthly * 12) })}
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
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useI18n();
  // Google Play once the upgraded app is released, the web studio until then.
  const startUrl = company.playUrl ?? company.studioUrl;
  return (
    <section className="lean-section final-cta" id="get-app" aria-labelledby="final-title">
      <div className="wrap">
        <h2 className="lean-title" id="final-title">
          {t("다음 광고는,")}
          <br />
          <span>{t("당신의 상품입니다.")}</span>
        </h2>
        <a className="final-button" href={startUrl} target="_blank" rel="noopener noreferrer">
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

export function CompanySection({ onContact }: { onContact: () => void }) {
  const { t } = useI18n();
  return (
    <section className="lean-section company-section" id="about" aria-labelledby="about-title">
      <div className="wrap">
        <h2 className="lean-title is-small" id="about-title">
          {t("셀업랩스가 만듭니다.")}
        </h2>
        <ul className="company-facts-line" id="technology">
          <li>
            <strong>{t("특허 1건 출원")}</strong>
            <span>{company.patent}</span>
          </li>
          <li>
            <strong>{t("연구개발전담부서")}</strong>
            <span>{t("운영 중")}</span>
          </li>
        </ul>
        <button type="button" className="company-contact" onClick={onContact}>
          {t("도입·제휴 문의")}
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
