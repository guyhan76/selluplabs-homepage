import { ArrowUpRight, Check } from "lucide-react";
import { useI18n } from "./i18n";
import { formats, LAUNCH, launchPrice, type CustomFormat } from "./customFormats";

export type { CustomFormat };

/* The made-to-order page (#custom, or /custom on the site): the four things
   SellUp Labs makes for a client, with what each costs, a button to order
   each one and one that opens the consultation form set to that kind of
   work. The formats and prices are in customFormats.ts. */
const promises = [
  "시안 승인 전에는 전액 환불해 드려요.",
  "상품과 다르게 나오면 무료로 고쳐 드려요.",
  "완성 파일은 JPG·PNG(영상은 MP4)로 드려요. 원본 디자인 파일은 포함되지 않아요.",
];

const steps = [
  { title: "주문", text: "바로 주문하거나, 상담으로 구성을 먼저 정해요." },
  { title: "사진·결제", text: "상품 사진을 보내고 카드나 계좌이체로 결제해요." },
  { title: "시안 확인", text: "시안을 먼저 보여 드리고 의견을 반영해요." },
  { title: "완성 파일", text: "바로 쓸 수 있는 파일로 보내 드려요." },
];

export function CustomOrderPage({
  onContact,
}: {
  onContact: (type: "service" | "detail", format?: CustomFormat) => void;
}) {
  const { t } = useI18n();
  const won = (price: number) =>
    t("{price}원", { price: price.toLocaleString("ko-KR") });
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
          {LAUNCH && (
            <p className="custom-launch">
              <strong>
                {t("런칭 특가 · 선착순 {orders}건 {rate}% 할인", {
                  orders: String(LAUNCH.orders),
                  rate: String(LAUNCH.rate * 100),
                })}
              </strong>
              <span>
                {t("원페이지 이미지, 캐러셀, 상세페이지 주문에 적용돼요. 완성물을 셀업랩스 작업 사례로 소개하고 짧은 후기를 남겨 주시는 조건이에요.")}
              </span>
            </p>
          )}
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
                  <img src={format.image} alt="" decoding="async" />
                )}
              </div>
              <div className="custom-body">
                <h2>{t(format.name)}</h2>
                <p className="custom-summary">{t(format.summary)}</p>
                <p className="custom-uses">{t(format.uses)}</p>
                <p className="custom-vat">
                  {t("부가세 포함")}
                  {LAUNCH && format.id !== "motion" && (
                    <span className="custom-badge">
                      {t("런칭 특가 {rate}%", { rate: String(LAUNCH.rate * 100) })}
                    </span>
                  )}
                </p>
                <dl className="custom-prices">
                  {format.packs.map((pack) => (
                    <div key={pack.name}>
                      <dt>{t(pack.name)}</dt>
                      {LAUNCH && format.id !== "motion" ? (
                        <dd>
                          <span className="custom-was">
                            <span className="sr-only">{t("정가")} </span>
                            {won(pack.price)}
                          </span>{" "}
                          <span className="custom-now">
                            <span className="sr-only">{t("런칭 특가")} </span>
                            {won(launchPrice(pack.price))}
                          </span>
                        </dd>
                      ) : (
                        <dd>{won(pack.price)}</dd>
                      )}
                      <dd className="custom-pack-detail">{t(pack.detail)}</dd>
                    </div>
                  ))}
                </dl>
                <div className="custom-actions">
                  <a className="custom-button" href={`/order/?type=${format.id}`}>
                    {t("바로 주문하기")}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    className="custom-button is-quiet"
                    onClick={() => onContact(format.inquiry, format.id)}
                  >
                    {t("상담 문의하기")}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <ul className="custom-promises">
          {promises.map((promise) => (
            <li key={promise}>
              <Check size={18} aria-hidden="true" />
              {t(promise)}
            </li>
          ))}
        </ul>
        <p className="custom-note">
          {t("모든 가격은 부가세 포함이에요. 한 건에 2번까지 무료로 고쳐 드리고, 제작 기간은 사진과 결제를 확인한 다음 영업일부터 계산해요.")}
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
