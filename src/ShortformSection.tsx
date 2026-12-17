import { ArrowUpRight, Check } from "lucide-react";
import { useI18n } from "./i18n";

/* SellUp Labs' second business: personal-branding short-form video for
   people who appear in their own reels (clinic directors, beauty-shop
   owners, professionals, founders). Everything here comes from the
   shortform team's own sales and content-strategy notes
   (sellup-shortform-studio, docs/training/sales). No results, clients or
   view counts are claimed until real, approved ones exist. */

// The 3331 month: ten reels, each with one job in the funnel.
const mix = [
  { id: "reach", count: 3, name: "노출형", role: "새로운 사람이 계정을 발견합니다." },
  { id: "human", count: 3, name: "인간미형", role: "대표님의 태도와 분위기로 호감을 쌓습니다." },
  { id: "expert", count: 3, name: "전문가형", role: "전문 정보로 댓글과 자료 신청을 이끕니다." },
  { id: "convert", count: 1, name: "전환형", role: "상담 신청과 결제로 연결합니다." },
] as const;

const funnel = ["노출", "호감", "신뢰", "잠재고객", "상담"];

const included = [
  "기획과 대본",
  "촬영 (서울·경기 출장 포함)",
  "편집",
  "썸네일 · 캡션 세팅",
  "무료 자료 제작",
  "댓글 자동 DM 세팅",
];

// Prices from the shortform team's rate card, per month, VAT excluded.
const MANWON = 10_000;
const plan = { launch: 200, regular: 300, threeMonths: 290, sixMonths: 270, launchSeats: 10 };

export function ShortformSection({ onContact }: { onContact: () => void }) {
  const { t, language } = useI18n();
  // Korean reads prices in 만 원 (200만 원); English in full won.
  const price = (manwon: number) =>
    language === "en" ? `₩${(manwon * MANWON).toLocaleString("en-US")}` : `${manwon}만 원`;
  return (
    <section className="lean-section shortform-section" id="shortform" aria-labelledby="shortform-title">
      <div className="wrap">
        <div className="sf-head">
          <p className="sf-eyebrow">{t("셀업랩스 숏폼 대행")}</p>
          <h2 className="lean-title" id="shortform-title">
            {t("조회수보다,")}
            <br />
            <span>{t("상담이 오는 릴스.")}</span>
          </h2>
          <p className="lean-line">
            {t("대표님이 직접 출연하는 퍼스널 브랜딩 숏폼. 기획부터 업로드까지 셀업랩스가 맡습니다.")}
          </p>
          <p className="sf-audience">{t("병원 · 뷰티 · 전문직 · 대표님")}</p>
          <ol className="sf-funnel" aria-label={t("시청자가 고객이 되는 흐름")}>
            {funnel.map((step) => (
              <li key={step}>
                <span>{t(step)}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="sf-block sf-mix">
          <h3 className="sf-title">
            {t("한 달 10편,")} <span>3·3·3·1.</span>
          </h3>
          <p className="sf-line">
            {t("판매 영상만 반복하지 않습니다. 열 편이 각자 다른 역할을 맡아 한 사람을 상담까지 데려갑니다.")}
          </p>
          <div className="sf-bar" aria-hidden="true">
            {mix.flatMap((item) =>
              Array.from({ length: item.count }, (_, index) => (
                <span className={`is-${item.id}`} key={`${item.id}-${index}`} />
              )),
            )}
          </div>
          <ul className="sf-types">
            {mix.map((item) => (
              <li className={`is-${item.id}`} key={item.id}>
                <span className="sf-count">
                  {item.count === 1 ? t("1편") : t("{count}편", { count: String(item.count) })}
                </span>
                <strong>{t(item.name)}</strong>
                <small>{t(item.role)}</small>
              </li>
            ))}
          </ul>
        </div>

        <div className="sf-block sf-time">
          <div className="sf-time-copy">
            <h3 className="sf-title">
              {t("한 달에 한 번,")}
              <br />
              <span>{t("2시간이면 됩니다.")}</span>
            </h3>
            <p className="sf-line">
              {t("대본은 저희가 씁니다. 촬영 날 대본대로 말씀만 하시면 표정과 말투까지 현장에서 함께 맞춥니다.")}
            </p>
          </div>
          <ul className="sf-included" aria-label={t("포함 내용")}>
            {included.map((item) => (
              <li key={item}>
                <Check size={18} aria-hidden="true" />
                {t(item)}
              </li>
            ))}
          </ul>
        </div>

        <div className="sf-block sf-plan">
          <p className="sf-plan-badge">
            {t("런칭 특가 · 선착순 {seats}곳", { seats: String(plan.launchSeats) })}
          </p>
          <h3 className="sf-plan-name">{t("월 10편 올인원")}</h3>
          <p className="sf-plan-price">
            <strong>{price(plan.launch)}</strong>
            <span>{t(" / 월")}</span>
          </p>
          <p className="sf-plan-regular">
            {t("정상가")} <s>{price(plan.regular)}</s>
          </p>
          <dl className="sf-terms">
            <div>
              <dt>{t("3개월 계약")}</dt>
              <dd>{t("월 {price}", { price: price(plan.threeMonths) })}</dd>
            </div>
            <div>
              <dt>{t("6개월 계약")}</dt>
              <dd>{t("월 {price}", { price: price(plan.sixMonths) })}</dd>
            </div>
          </dl>
          <button type="button" className="sf-button" onClick={onContact}>
            {t("숏폼 대행 상담 신청")}
            <ArrowUpRight size={18} aria-hidden="true" />
          </button>
          <p className="lean-footnote">
            {t("부가세 별도. 서울·경기 외 지역은 출장비 20~30만 원이 추가됩니다. 직접 촬영하시면 월 50만 원을 빼 드립니다. 런칭 특가는 성과·포트폴리오 활용 동의 조건입니다.")}
          </p>
        </div>
      </div>
    </section>
  );
}
