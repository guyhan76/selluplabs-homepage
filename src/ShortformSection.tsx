import {
  ArrowUpRight,
  BriefcaseBusiness,
  Calculator,
  Check,
  Presentation,
  Stethoscope,
} from "lucide-react";
import { useI18n } from "./i18n";

/* SellUp Labs' second business: personal-branding short-form video for
   people who appear in their own reels (clinic directors, beauty-shop
   owners, professionals, founders). Everything here comes from the
   shortform team's own sales and content-strategy notes
   (sellup-shortform-studio, docs/training/sales). No results, clients or
   view counts are claimed until real, approved ones exist. */

// The 3331 month: ten reels, each with one job in the funnel.
const mix = [
  {
    id: "reach",
    count: 3,
    name: "노출형",
    role: "새로운 사람이 계정을 발견합니다.",
  },
  {
    id: "human",
    count: 3,
    name: "인간미형",
    role: "대표님의 태도와 분위기로 호감을 쌓습니다.",
  },
  {
    id: "expert",
    count: 3,
    name: "전문가형",
    role: "전문 정보로 댓글과 자료 신청을 이끕니다.",
  },
  {
    id: "convert",
    count: 1,
    name: "전환형",
    role: "상담 신청과 결제로 연결합니다.",
  },
] as const;

const funnel = ["노출", "호감", "신뢰", "잠재고객", "상담"];

/* Who personal branding is for: the professionals the sales guide names
   (원장, 변호사, 세무사, 회계사, 강사, 대표자), each with the moment they
   lose a client today and what the reels do about it. */
const professions = [
  {
    icon: Calculator,
    name: "세무사 · 회계사 · 변호사 · 노무사",
    now: "실력은 자신 있지만, 상담이 ‘생각해 보고 연락드릴게요’로 끝납니다.",
    reels: "자주 받는 질문에 30초로 답해, 상담 전에 신뢰를 먼저 쌓습니다.",
  },
  {
    icon: Stethoscope,
    name: "병원 · 치과 · 한의원 원장",
    now: "블로그 노출은 예전 같지 않고, 광고비만큼 신규 환자가 늘지 않습니다.",
    reels: "원장님의 설명 방식과 진료 철학을 내원 전에 먼저 보여줍니다.",
  },
  {
    icon: BriefcaseBusiness,
    name: "기업 컨설턴트 · 법인 영업",
    now: "관심 고객은 많은데, 비슷해 보여 결국 수수료로 비교됩니다.",
    reels: "현장 노하우를 보여 ‘이 사람에게 맡기고 싶다’를 만듭니다.",
  },
  {
    icon: Presentation,
    name: "강사 · 코치 · 1인 전문가",
    now: "브랜딩이 중요한 건 알지만, 무엇부터 말해야 할지 막막합니다.",
    reels: "월 10편 기획표로 무엇을 말할지부터 정해 드립니다.",
  },
] as const;

/* Planning examples written to the team's script guide. Each phone shows
   a stock photo (Unsplash licence) of the kind of scene the reel would be
   shot in; the page says these are staged examples. (head 12–16
   characters, target and number on the first screen, one action at the
   end). They are drafts, not client work. */
const cases = [
  {
    id: "tax",
    type: "expert",
    field: "세무사",
    head: ["사장님,", "놓친 경비 5가지 체크"],
    line: "매출은 늘었는데, 통장은 왜 그대로죠?",
    target: "연매출 3억 원 이상 사업자",
    action: "체크리스트는 댓글로 받아 가세요.",
  },
  {
    id: "law",
    type: "expert",
    field: "변호사",
    head: ["재산분할,", "상담 전 정리할 3가지"],
    line: "무엇부터 물어봐야 할지 막막하다면",
    target: "이혼을 고민하는 분",
    action: "정리 양식은 댓글로 보내 드립니다.",
  },
  {
    id: "skin",
    type: "reach",
    field: "피부과 원장",
    head: ["2030 피부과 시술,", "7가지 비교"],
    line: "처음이라면 무엇부터 받아야 할까요?",
    target: "피부과가 처음인 2030",
    action: "비교표는 저장해 두세요.",
  },
  {
    id: "dental",
    type: "expert",
    field: "치과 원장",
    head: ["임플란트 상담 전", "물어볼 질문 3가지"],
    line: "상담 때 무엇을 물어야 할지 모르셨죠?",
    target: "임플란트를 고민하는 50대",
    action: "질문 목록은 댓글로 받아 가세요.",
  },
  {
    id: "clinic",
    type: "human",
    field: "한의원 원장",
    head: ["진료가 끝난 뒤,", "원장의 30분"],
    line: "오늘 받은 질문을 다시 적어 봅니다",
    target: "동네 한의원을 찾는 분",
    action: "궁금한 점은 댓글로 남겨 주세요.",
  },
  {
    id: "consult",
    type: "convert",
    field: "기업 컨설턴트",
    head: ["정책자금,", "1:1 상담 신청받습니다"],
    line: "지난 영상에서 질문이 많았던 서류, 직접 봐 드립니다",
    target: "정책자금을 알아보는 대표님",
    action: "프로필 링크에서 상담을 신청하세요.",
  },
] as const;
const typeName = {
  reach: "노출형",
  human: "인간미형",
  expert: "전문가형",
  convert: "전환형",
} as const;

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
  {
    title: "화상 상담",
    detail: "같은 업종의 레퍼런스와 대본 예시를 함께 봅니다.",
  },
  { title: "맞춤 견적", detail: "업종, 촬영 지역, 계약 기간에 맞춰 드립니다." },
];

export function ShortformSection({ onContact }: { onContact: () => void }) {
  const { t } = useI18n();
  return (
    <section
      className="lean-section shortform-section"
      id="shortform"
      aria-labelledby="shortform-title"
    >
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
            {t(
              "대표님이 직접 출연하는 퍼스널 브랜딩 숏폼. 기획부터 업로드까지 셀업랩스가 맡습니다.",
            )}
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

        <div className="sf-block sf-pros">
          <h3 className="sf-title">
            {t("실력이 비슷해 보이면,")}
            <br />
            <span>{t("고객은 먼저 본 사람에게 갑니다.")}</span>
          </h3>
          <p className="sf-line">
            {t(
              "전문직 퍼스널 브랜딩은 매일 받는 질문에 대표님이 직접 답하는 일입니다. 상담 전에 신뢰가 먼저 쌓입니다.",
            )}
          </p>
          <ul className="sf-pros-list">
            {professions.map(({ icon: Icon, name, now, reels }) => (
              <li key={name}>
                <span className="sf-pros-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <strong>{t(name)}</strong>
                <p className="sf-pros-now">{t(now)}</p>
                <p className="sf-pros-reels">
                  <span>{t("릴스로")}</span>
                  {t(reels)}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="sf-block sf-cases">
          <p className="sf-kicker">{t("업종별 기획 예시")}</p>
          <h3 className="sf-title">
            {t("질문 하나가,")}
            <br />
            <span>{t("릴스 한 편이 됩니다.")}</span>
          </h3>
          <p className="sf-line">
            {t(
              "고객이 매일 묻는 질문을 첫 화면 한 줄로 바꿉니다. 3초 안에 ‘내 얘기다’ 싶도록.",
            )}
          </p>
          <ul
            className="sf-case-rail"
            tabIndex={0}
            aria-label={t("업종별 릴스 기획 예시")}
          >
            {cases.map((item) => (
              <li key={item.id}>
                <figure className="sf-phone" aria-hidden="true">
                  <span className={`sf-phone-type is-${item.type}`}>
                    {t(typeName[item.type])}
                  </span>
                  <span className="sf-phone-head">
                    {t(item.head[0])}
                    <em>{t(item.head[1])}</em>
                  </span>
                  <img
                    className="sf-phone-photo"
                    src={`/images/shortform/${item.id}.webp`}
                    alt=""
                    width={480}
                    height={853}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="sf-phone-line">{t(item.line)}</span>
                </figure>
                <div className="sf-case-copy">
                  <strong>{t(item.field)}</strong>
                  <span className="sf-case-type">
                    <i className={`is-${item.type}`} aria-hidden="true" />
                    {t(typeName[item.type])}
                  </span>
                  <p className="sf-case-head">
                    {t(item.head[0])} {t(item.head[1])}
                  </p>
                  <dl>
                    <dt>{t("누구에게")}</dt>
                    <dd>{t(item.target)}</dd>
                    <dt>{t("첫 대사")}</dt>
                    <dd>“{t(item.line)}”</dd>
                    <dt>{t("마지막 행동")}</dt>
                    <dd>{t(item.action)}</dd>
                  </dl>
                </div>
              </li>
            ))}
          </ul>
          <p className="lean-footnote sf-case-note">
            {t(
              "셀업랩스 대본 기준으로 쓴 기획 예시이며, 사진은 연출 예시로 실제 고객 영상이 아닙니다. 병원 콘텐츠는 의료진 검토와 필요한 심의를 거쳐 게시합니다.",
            )}
          </p>
        </div>

        <div className="sf-block sf-mix">
          <h3 className="sf-title">
            {t("한 달 10편,")} <span>3·3·3·1.</span>
          </h3>
          <p className="sf-line">
            {t(
              "판매 영상만 반복하지 않습니다. 열 편이 각자 다른 역할을 맡아 한 사람을 상담까지 데려갑니다.",
            )}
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
                  {item.count === 1
                    ? t("1편")
                    : t("{count}편", { count: String(item.count) })}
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
              {t(
                "대본은 저희가 씁니다. 촬영 날 대본대로 말씀만 하시면 표정과 말투까지 현장에서 함께 맞춥니다.",
              )}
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
