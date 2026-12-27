/* The four things SellUp Labs makes to order, shared by the made-to-order
   page and its section on the homepage. Prices include VAT. They were set
   against Korean freelance-market rates in December 2026 (Kmong, Soomgo,
   agency price lists): one ad image KRW 20-50k, card news KRW 11-25k a
   slide, a detail page KRW 200k on average for design alone and KRW
   500k-1M with planning. The order page and the server hold the same
   amounts: public/order/order.js, worker/orders.js. */
export type CustomFormat = "onepage" | "carousel" | "detail" | "motion";

export const formats: {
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

/* Launch offer: the first ten image orders (not motion ads) get 20% off, for
   agreeing to be shown as a case with a short review. The order page and the
   server count the ten and must match: worker/orders.js LAUNCH.
   Set LAUNCH to null to end the offer (here and there). */
export const LAUNCH: { rate: number; orders: number } | null = { rate: 0.2, orders: 10 };
export const launchPrice = (price: number) =>
  LAUNCH ? Math.round((price * (1 - LAUNCH.rate)) / 100) * 100 : price;

