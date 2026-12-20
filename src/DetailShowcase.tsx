import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";

/* Detail pages: the long product pages made for Coupang and Smart Store.
   The finished pages stand side by side (in two even rows past ten), each one scrolling slowly through
   its own screen so the whole page reads at a glance, from the hook at the
   top to the buy button at the bottom. A pause button stops the motion,
   and reduced motion shows each page from its top without moving.
   Pressing a page opens it full size, to read from top to bottom. */
export const detailPages = [
  { id: "renergie", label: ["화장품", "Cosmetics"], title: ["랑콤 레네르지 콜라겐 리프트 크림", "Lancôme Rénergie collagen lift cream"], width: 320, height: 4320, fullWidth: 860, fullHeight: 11610 },
  { id: "corsa", label: ["러닝화", "Running shoes"], title: ["벨타로 코르사 01 러닝화", "Veltaro Corsa 01 running shoes"], width: 320, height: 3631, fullWidth: 705, fullHeight: 8000 },
  { id: "seolhyang", label: ["딸기", "Strawberries"], title: ["설향 딸기 500g", "Seolhyang strawberries, 500 g"], width: 320, height: 2560, fullWidth: 860, fullHeight: 6880 },
  { id: "monitor", label: ["모니터", "Monitor"], title: ["49인치 퀀텀닷 커브드 모니터", "49-inch quantum-dot curved monitor"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040 },
  { id: "valdessi", label: ["가방", "Bag"], title: ["발데시 노도 위빙백", "Valdessi Nodo woven bag"], width: 320, height: 3520, fullWidth: 860, fullHeight: 9460 },
  { id: "patek", label: ["시계", "Watch"], title: ["파텍필립 곤돌로 여성 시계", "Patek Philippe Gondolo women's watch"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040 },
  { id: "earphone", label: ["이어폰", "Earphones"], title: ["아이리버 C타입 이어폰", "iriver USB-C earphones"], width: 320, height: 3600, fullWidth: 860, fullHeight: 9675 },
  { id: "maxmara", label: ["코트", "Coat"], title: ["막스마라 벨트 코트", "Max Mara belted coat"], width: 320, height: 3600, fullWidth: 860, fullHeight: 9675 },
  { id: "gucci", label: ["선글라스", "Sunglasses"], title: ["구찌 라운드 선글라스", "Gucci round sunglasses"], width: 320, height: 2560, fullWidth: 860, fullHeight: 6880 },
  { id: "stuart", label: ["구두", "Shoes"], title: ["스튜어트 와이츠먼 스타시 뮬", "Stuart Weitzman Stacie mule"], width: 320, height: 2800, fullWidth: 860, fullHeight: 7525 },
  { id: "ariel-mask", label: ["마스크팩", "Sheet mask"], title: ["아리얼 엑스퍼트 펩타이드 콜라겐 레티놀 겔 마스크", "Ariel Expert peptide collagen retinol gel mask"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040 },
  { id: "pineroam-tent", label: ["텐트", "Tent"], title: ["파인로엄 원터치 팝업 텐트", "Pineroam one-touch pop-up tent"], width: 320, height: 4240, fullWidth: 860, fullHeight: 11395 },
  { id: "melloway-stroller", label: ["유모차", "Stroller"], title: ["멜로웨이 휴대용 유모차 M2", "Melloway M2 travel stroller"], width: 320, height: 4400, fullWidth: 860, fullHeight: 11825 },
] as const;

/* Up to ten pages share one row; past ten they split into two even rows. */
const wallColumns =
  detailPages.length > 10 ? Math.ceil(detailPages.length / 2) : detailPages.length;
const wallPath = (id: string) => `/images/detail/${id}.webp`;
const fullPath = (id: string) => `/images/detail/${id}-full.webp`;

export function DetailShowcase() {
  const { t, language } = useI18n();
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const pick = (pair: readonly [string, string]) => (language === "en" ? pair[1] : pair[0]);
  const show = (index: number) => {
    setOpen(index);
    if (!viewer.current?.open) viewer.current?.showModal();
  };
  const turn = (step: number) =>
    setOpen((current) =>
      current === null ? current : Math.max(0, Math.min(detailPages.length - 1, current + step)),
    );
  // Each page starts reading from its top.
  useEffect(() => {
    reader.current?.scrollTo({ top: 0 });
  }, [open]);
  const page = open === null ? null : detailPages[open];
  return (
    <section className="format-section detail-section" id="detail" aria-labelledby="detail-title">
      <header className="wrap format-head">
        <p className="format-eyebrow">{t("상세페이지")}</p>
        <h2 id="detail-title">{t("끝까지 읽히게 만듭니다.")}</h2>
        <p>
          {t(
            "사진과 핵심 특징만 넣으면, 첫 화면의 후킹부터 구매 안내까지 한 페이지로 이어집니다. 실제 사례 {count}개를 눌러서 끝까지 읽어 보세요.",
            { count: detailPages.length },
          )}
        </p>
        <a className="plain-action" href={company.studioUrl + "#detail-page"}>
          {t("상세페이지 만들기")} <ArrowUpRight size={17} />
        </a>
      </header>
      <div className={"wrap detail-wall" + (paused ? " is-paused" : "")}>
        <ul
          className="detail-pages"
          tabIndex={0}
          aria-label={t("상세페이지 사례 {count}개", { count: detailPages.length })}
          style={{ "--columns": wallColumns } as CSSProperties}
        >
          {detailPages.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                className="detail-card"
                aria-haspopup="dialog"
                aria-label={t("{label}, {title} 상세페이지 크게 보기", {
                  label: pick(item.label),
                  title: pick(item.title),
                })}
                onClick={() => show(index)}
              >
                <span className="detail-screen">
                  <img
                    src={wallPath(item.id)}
                    alt=""
                    width={item.width}
                    height={item.height}
                    loading="lazy"
                    decoding="async"
                    /* Neighbours move at different speeds so the wall never
                       reads as one block. */
                    style={{ animationDuration: `${34 + (index % 3) * 8}s`, animationDelay: `${-index * 3}s` }}
                  />
                  <span className="zoom-mark" aria-hidden="true">
                    <Maximize2 size={14} />
                  </span>
                </span>
                <span className="detail-label">{pick(item.label)}</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="detail-toggle"
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
          {paused ? t("다시 재생") : t("움직임 멈추기")}
        </button>
      </div>
      <p className="wrap sample-note">
        {t("aiadcast 제작 예시입니다. 이미지 속 브랜드·가격·혜택은 예시의 일부입니다.")}
      </p>
      <dialog
        ref={viewer}
        className="detail-viewer"
        aria-labelledby="detail-viewer-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) viewer.current?.close();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") turn(1);
          if (event.key === "ArrowLeft") turn(-1);
        }}
        onClose={() => setOpen(null)}
      >
        {page && open !== null && (
          <>
            <div className="detail-viewer-bar">
              <div>
                <h3 id="detail-viewer-title">{pick(page.title)}</h3>
                <p>
                  {pick(page.label)} · {open + 1} / {detailPages.length}
                </p>
              </div>
              <div className="detail-viewer-actions">
                <button
                  type="button"
                  aria-label={t("이전 상세페이지")}
                  aria-disabled={open === 0}
                  onClick={() => turn(-1)}
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  aria-label={t("다음 상세페이지")}
                  aria-disabled={open === detailPages.length - 1}
                  onClick={() => turn(1)}
                >
                  <ChevronRight size={20} />
                </button>
                <button
                  type="button"
                  aria-label={t("상세페이지 닫기")}
                  onClick={() => viewer.current?.close()}
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="detail-viewer-page" ref={reader} tabIndex={0}>
              <img
                key={page.id}
                src={fullPath(page.id)}
                alt={t("{title} 상세페이지 전체", { title: pick(page.title) })}
                width={page.fullWidth}
                height={page.fullHeight}
                decoding="async"
              />
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
