import { ArrowUpRight } from "lucide-react";
import { useI18n } from "./i18n";

/* The made-to-order page (#custom, or /custom on the site): the four things
   SellUp Labs makes for a client, with what each costs and one button that
   opens the consultation form already set to that kind of work. Only the
   8-second motion ad has a fixed price (the /order page); the other three
   are quoted after a consultation until fixed prices are decided. */
export type CustomFormat = "onepage" | "carousel" | "detail" | "motion";

const formats: {
  id: CustomFormat;
  name: string;
  summary: string;
  uses: string;
  image: string;
  clip?: string;
  inquiry: "service" | "detail";
}[] = [
  {
    id: "onepage",
    name: "원페이지 이미지",
    summary: "상품 하나를 한 장에 담은 광고 이미지",
    uses: "SNS 피드, 광고, 스토어 대표 이미지",
    image: "/images/campaigns/single/down-coat.webp",
    inquiry: "service",
  },
  {
    id: "carousel",
    name: "캐러셀",
    summary: "넘겨 보며 읽는 여러 장의 광고 이미지",
    uses: "인스타그램 게시물(캐러셀), 카드뉴스",
    image: "/images/campaigns/running/1.webp",
    inquiry: "service",
  },
  {
    id: "detail",
    name: "상세페이지",
    summary: "구매를 결정하게 하는 긴 상품 설명 페이지",
    uses: "쿠팡, 스마트스토어, 자사몰",
    image: "/images/detail/carvelone.webp",
    inquiry: "detail",
  },
  {
    id: "motion",
    name: "모션 8초 광고",
    summary: "상품 사진 1장으로 만드는 8초 세로 광고 영상",
    uses: "릴스, 쇼츠, 스토리 광고",
    image: "/images/motion/car-wash.webp",
    clip: "/images/motion/car-wash.mp4",
    inquiry: "service",
  },
];

const motionPacks = [
  { name: "1편", price: "49,500원" },
  { name: "4편 + 광고 이미지 4장", price: "196,000원" },
  { name: "8편 + 광고 이미지 8장", price: "380,000원" },
];

const steps = [
  { title: "상담 문의", text: "만들 상품과 쓰실 곳을 남겨 주세요." },
  { title: "견적 안내", text: "확인 후 연락드려 가격과 일정을 알려 드려요." },
  { title: "시안 확인", text: "시안을 먼저 보여 드리고 의견을 반영해요." },
  { title: "완성 파일", text: "바로 쓸 수 있는 파일로 보내 드려요." },
];

export function CustomOrderPage({
  onContact,
}: {
  onContact: (type: "service" | "detail", format?: CustomFormat) => void;
}) {
  const { t } = useI18n();
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <section className="custom-page" id="custom" aria-labelledby="custom-title">
      <div className="wrap">
        <header className="custom-head">
          <p className="custom-kicker">{t("주문제작")}</p>
          <h1 id="custom-title">
            {t("필요한 광고,")}
            <br />
            <span>{t("셀업랩스가 만들어 드립니다.")}</span>
          </h1>
          <p className="custom-lead">
            {t("원페이지 이미지, 캐러셀, 상세페이지, 모션 8초 광고. 상품 사진만 보내 주세요.")}
          </p>
        </header>

        <ul className="custom-formats">
          {formats.map((format) => (
            <li className="custom-card" key={format.id} id={`custom-${format.id}`}>
              <div className="custom-visual">
                {format.clip && !reducedMotion ? (
                  <video
                    src={format.clip}
                    poster={format.image}
                    muted
                    loop
                    playsInline
                    autoPlay
                    preload="metadata"
                    aria-hidden="true"
                  />
                ) : (
                  <img src={format.image} alt="" loading="lazy" decoding="async" />
                )}
              </div>
              <div className="custom-body">
                <h2>{t(format.name)}</h2>
                <p className="custom-summary">{t(format.summary)}</p>
                <p className="custom-uses">{t(format.uses)}</p>
                {format.id === "motion" ? (
                  <dl className="custom-prices">
                    {motionPacks.map((pack) => (
                      <div key={pack.name}>
                        <dt>{t(pack.name)}</dt>
                        <dd>{t(pack.price)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="custom-quote">
                    <strong>{t("상담 후 견적")}</strong>
                    <span>{t("상품 수와 분량에 맞춰 안내해 드려요.")}</span>
                  </p>
                )}
                <div className="custom-actions">
                  {format.id === "motion" && (
                    <a className="custom-button" href="/order/">
                      {t("바로 주문하기")}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    className={format.id === "motion" ? "custom-button is-quiet" : "custom-button"}
                    onClick={() => onContact(format.inquiry, format.id)}
                  >
                    {t("상담 문의하기")}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="custom-note">
          {t("모션 8초 광고는 부가세 포함 가격이에요. 다른 형식은 상담에서 정확한 가격과 일정을 안내해 드려요.")}
        </p>

        <div className="custom-flow">
          <h2>{t("이렇게 진행해요")}</h2>
          <ol>
            {steps.map((step, index) => (
              <li key={step.title}>
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <strong>{t(step.title)}</strong>
                <p>{t(step.text)}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="custom-end">
          <p>{t("어떤 형식이 맞을지 모르겠다면, 편하게 물어보세요.")}</p>
          <button
            type="button"
            className="sf-button"
            onClick={() => onContact("service")}
          >
            {t("상담 문의하기")}
          </button>
        </div>
      </div>
    </section>
  );
}
