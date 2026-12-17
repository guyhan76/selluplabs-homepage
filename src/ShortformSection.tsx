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

/* No price on the page: a published figure anchors the offer before the
   value is shown, and the quote depends on field, filming location and
   contract length. The consultation itself is the next step instead. */
const consultSteps = [
  { title: "문의 남기기", detail: "업종과 지금 운영 중인 계정을 알려주세요." },
  { title: "화상 상담", detail: "같은 업종의 레퍼런스와 대본 예시를 함께 봅니다." },
  { title: "맞춤 견적", detail: "업종, 촬영 지역, 계약 기간에 맞춰 드립니다." },
];

export function ShortformSection({ onContact }: { onContact: () => void }) {
  const { t } = useI18n();
  return (
    <section className="lean-section shortform-section" id="shortform" aria-labelledby="shortform-title">
      <div className="wrap">
        <div className="sf-head">
          <p className="sf-eyebrow">
            {t("셀업랩스 숏폼 대행")}
            <a className="sf-offer" href="#shortform-plan">
              {t("런칭 특가 진행 중")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </p>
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

        <div className="sf-block sf-plan" id="shortform-plan">
          <p className="sf-plan-badge">
            <span className="sf-live" aria-hidden="true" />
            {t("런칭 특가 진행 중")}
          </p>
          <h3 className="sf-plan-name">{t("월 10편 올인원")}</h3>
          <p className="sf-plan-quote">{t("상담 후 견적")}</p>
          <ol className="sf-consult">
            {consultSteps.map((step, index) => (
              <li key={step.title}>
                <span className="sf-consult-number" aria-hidden="true">
                  {index + 1}
                </span>
                <strong>{t(step.title)}</strong>
                <small>{t(step.detail)}</small>
              </li>
            ))}
          </ol>
          <button type="button" className="sf-button" onClick={onContact}>
            {t("숏폼 대행 상담 신청")}
            <ArrowUpRight size={18} aria-hidden="true" />
          </button>
          <p className="lean-footnote">
            {t("런칭 특가 조건은 상담에서 안내해 드립니다. 상담은 무료입니다.")}
          </p>
        </div>
      </div>
    </section>
  );
}
