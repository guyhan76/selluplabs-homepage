import { useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";

/* Sections that answer what a visitor came to find out, in the order they
   ask it: is it worth it compared with hiring a designer, how does it work,
   and what does it cost. Prices and credit rates match aiadcast's own
   pricing table (src/pricing.ts in aiadcast-next): one image uses 5 credits. */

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

// The outsourcing figures come from one public listing on Kmong, linked in
// the note under the comparison. Update both together.
const OUTSOURCE_SOURCE = "https://kmong.com/gig/635586";

export function CompareSection() {
  const { t } = useI18n();
  const plusPerImage = perImage(plans[0].monthly, plans[0].credits);
  const rows = [
    {
      label: t("1장 비용"),
      outsourced: t("18,000원"),
      aiadcast: t("약 {price}원", { price: won(plusPerImage) }),
    },
    {
      label: t("받기까지"),
      outsourced: t("작업일 2일"),
      aiadcast: t("원페이지 3분 · 캐러셀 5분"),
    },
    {
      label: t("고치기"),
      outsourced: t("수정 2회까지"),
      aiadcast: t("정밀편집으로 바꿀 부분만 요청"),
    },
    {
      label: t("준비할 것"),
      outsourced: t("기획안 · 문구 · 참고 이미지"),
      aiadcast: t("상품 사진과 설명"),
    },
  ];
  return (
    <section
      className="compare-section section-space"
      id="compare"
      aria-labelledby="compare-title"
    >
      <div className="wrap">
        <div className="visitor-heading">
          <h2 id="compare-title">
            {t("디자이너에게 맡기면 2일.")}
            <br />
            <span>{t("aiadcast는 3분.")}</span>
          </h2>
          <p>{t("SNS 광고 이미지 한 장을 기준으로 비교했어요.")}</p>
        </div>
        <div className="compare-table" role="table" aria-label={t("외주 제작과 aiadcast 비교")}>
          <div className="compare-row compare-head" role="row">
            <span role="columnheader" className="compare-label">
              <span className="visually-hidden">{t("항목")}</span>
            </span>
            <span role="columnheader">{t("외주 제작")}</span>
            <span role="columnheader" className="is-ours">
              aiadcast
            </span>
          </div>
          {rows.map((row) => (
            <div className="compare-row" role="row" key={row.label}>
              <span role="rowheader" className="compare-label">
                {row.label}
              </span>
              <span role="cell">{row.outsourced}</span>
              <span role="cell" className="is-ours">
                {row.aiadcast}
              </span>
            </div>
          ))}
        </div>
        <p className="compare-note">
          {t("외주 제작은 크몽에 등록된 SNS 피드 이미지 제작 서비스 한 곳의 가격(정사각형 1장, 수정 2회, 작업 2일)이며 판매자마다 다릅니다. aiadcast 1장 비용은 플러스 요금제(월 33,900원, 이미지 20장) 기준입니다.")}{" "}
          <a href={OUTSOURCE_SOURCE} target="_blank" rel="noopener noreferrer">
            {t("출처 보기")}
          </a>
        </p>
      </div>
    </section>
  );
}

export function HowSection() {
  const { t } = useI18n();
  const steps = [
    {
      title: t("사진과 설명 넣기"),
      body: t("상품 사진을 올리고 상품명, 특징, 가격이나 연락처처럼 광고에 넣을 내용을 적어요."),
    },
    {
      title: t("원페이지 또는 캐러셀 고르기"),
      body: t("한 장에 다 담을지, 여러 장을 넘기며 설득할지 골라요. 비율은 1:1 · 4:5 · 9:16 중에서 정해요."),
    },
    {
      title: t("완성된 광고 받기"),
      body: t("원페이지는 약 3분, 캐러셀은 약 5분이면 완성돼요. 고칠 곳은 정밀편집에서 말하듯 요청해요."),
    },
  ];
  return (
    <section className="how-section section-space" id="how" aria-labelledby="how-title">
      <div className="wrap how-grid">
        <div className="visitor-heading is-stacked">
          <h2 id="how-title">
            {t("사진 한 장이면")}
            <br />
            <span>{t("시작할 수 있어요.")}</span>
          </h2>
          <p>{t("프롬프트를 쓰거나 디자인 툴을 배울 필요가 없어요.")}</p>
          <a className="button button-dark" href={company.studioUrl} target="_blank" rel="noopener noreferrer">
            {t("광고 만들기")}
            <ArrowUpRight size={18} />
          </a>
        </div>
        <ol className="how-steps">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span className="how-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function PricingSection() {
  const { t, language } = useI18n();
  const [annual, setAnnual] = useState(false);
  const name = (pair: readonly [string, string]) => (language === "en" ? pair[1] : pair[0]);
  return (
    <section
      className="pricing-section section-space"
      id="pricing"
      aria-labelledby="pricing-title"
    >
      <div className="wrap">
        <div className="visitor-heading">
          <h2 id="pricing-title">
            {t("만드는 만큼 고르는")}
            <br />
            <span>{t("요금제.")}</span>
          </h2>
          <p>
            {t("광고 이미지 1장에 {credits}크레딧이 들어요. 4장짜리 캐러셀은 {carousel}크레딧이에요.", {
              credits: String(IMAGE_CREDITS),
              carousel: String(IMAGE_CREDITS * 4),
            })}
          </p>
        </div>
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
            const images = plan.credits / IMAGE_CREDITS;
            return (
              <li className="plan-card" key={plan.id}>
                <h3>{name(plan.name)}</h3>
                <p className="plan-price">
                  <strong>{won(monthly)}</strong>
                  {t("원 / 월")}
                </p>
                <p className="plan-billing">
                  {annual
                    ? t("연 {total}원 한 번에 결제", { total: won(plan.annualMonthly * 12) })
                    : t("매월 결제")}
                </p>
                <ul>
                  <li>
                    <Check size={16} aria-hidden="true" />
                    {t("매월 {credits}크레딧 · 이미지 {images}장", {
                      credits: String(plan.credits),
                      images: String(images),
                    })}
                  </li>
                  <li>
                    <Check size={16} aria-hidden="true" />
                    {t("1장당 약 {price}원", { price: won(perImage(monthly, plan.credits)) })}
                  </li>
                  <li>
                    <Check size={16} aria-hidden="true" />
                    {t("원페이지 · 캐러셀 · 포장재 광고")}
                  </li>
                </ul>
                <a
                  className="button button-dark"
                  href={company.studioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("{plan}로 시작하기", { plan: name(plan.name) })}
                  <ArrowUpRight size={18} />
                </a>
              </li>
            );
          })}
        </ul>
        <p className="pricing-note">
          {t("만든 광고 이미지는 상업적으로 사용할 수 있어요. 크레딧이 모자라면 추가 충전할 수 있고, 결제는 aiadcast에서 진행돼요.")}
        </p>
      </div>
    </section>
  );
}
