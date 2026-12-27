import { ArrowUpRight, Check } from "lucide-react";
import { useI18n } from "./i18n";

/* The made-to-order page (#custom, or /custom on the site): the four things
   SellUp Labs makes for a client, with what each costs and one button that
   opens the consultation form already set to that kind of work. Prices
   include VAT. They were set against Korean freelance-market rates in
   December 2026 (Kmong, Soomgo, agency price lists): one ad image KRW
   20-50k, card news KRW 11-25k a slide, a detail page KRW 200k on average
   for design alone and KRW 500k-1M with planning. The motion ad prices are
   those of the /order page. */
export type CustomFormat = "onepage" | "carousel" | "detail" | "motion";

const formats: {
  id: CustomFormat;
  name: string;
  summary: string;
  uses: string;
  image: string;
  clip?: string;
  inquiry: "service" | "detail";
  packs: { name: string; price: number; detail: string }[];
}[] = [
  {
    id: "onepage",
    name: "원페이지 이미지",
    summary: "상품 하나를 한 장에 담은 광고 이미지",
    uses: "SNS 피드, 광고, 스토어 대표 이미지",
    image: "/images/campaigns/single/smart-tv.webp",
    inquiry: "service",
    packs: [
      { name: "1장", price: 33_000, detail: "상품 1개 · 문구 포함 · 2영업일" },
      { name: "5장", price: 150_000, detail: "상품 5개까지 · 문구 포함 · 4영업일" },
    ],
  },
  {
    id: "carousel",
    name: "캐러셀",
    summary: "넘겨 보며 읽는 여러 장의 광고 이미지",
    uses: "인스타그램 게시물(캐러셀), 카드뉴스",
    image: "/images/campaigns/perfume/1.webp",
    inquiry: "service",
    packs: [
      { name: "5장 1세트", price: 99_000, detail: "기획·문구 포함 · 3영업일" },
      { name: "10장 1세트", price: 176_000, detail: "기획·문구 포함 · 5영업일" },
    ],
  },
  {
    id: "detail",
    name: "상세페이지",
    summary: "구매를 결정하게 하는 긴 상품 설명 페이지",
    uses: "쿠팡, 스마트스토어, 자사몰",
    image: "/images/detail/ariel-mask.webp",
    inquiry: "detail",
    packs: [
      { name: "6섹션", price: 198_000, detail: "기획·문구 포함 · 5영업일" },
      { name: "10섹션", price: 330_000, detail: "기획·문구 포함 · 7영업일" },
      { name: "10섹션 + 모션 2개", price: 495_000, detail: "움직이는 장면 2개 포함 · 10영업일" },
    ],
  },
  {
    id: "motion",
    name: "모션 8초 광고",
    summary: "상품 사진 1장으로 만드는 8초 세로 광고 영상",
    uses: "릴스, 쇼츠, 스토리 광고",
    image: "/images/detail/earphone/05-motion.webp",
    clip: "/images/detail/earphone/05-motion.mp4",
    inquiry: "service",
    packs: [
      { name: "1편", price: 49_500, detail: "8초 · 상품 1개 · 3영업일" },
      { name: "4편 + 광고 이미지 4장", price: 196_000, detail: "1편당 49,000원 · 5영업일" },
      { name: "8편 + 광고 이미지 8장", price: 380_000, detail: "1편당 47,500원 · 10영업일" },
    ],
  },
];

/* Launch offer: the first ten orders of the three consultation formats get
   20% off, for agreeing to be shown as a case with a short review. The
   motion ad is paid on the /order page at its own prices, so it is left out.
   Set LAUNCH to null to end the offer. */
const LAUNCH: { rate: number; orders: number } | null = { rate: 0.2, orders: 10 };
const launchPrice = (price: number) =>
  LAUNCH ? Math.round((price * (1 - LAUNCH.rate)) / 100) * 100 : price;

const promises = [
  "시안 승인 전에는 전액 환불해 드려요.",
  "상품과 다르게 나오면 무료로 고쳐 드려요.",
  "완성 파일은 JPG·PNG(영상은 MP4)로 드려요. 원본 디자인 파일은 포함되지 않아요.",
];

const steps = [
  { title: "상담 문의", text: "만들 상품과 쓰실 곳을 남겨 주세요." },
  { title: "주문 확정", text: "연락드려 구성과 일정을 정하고 결제해요." },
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
                  <img src={format.image} alt="" loading="lazy" decoding="async" />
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
