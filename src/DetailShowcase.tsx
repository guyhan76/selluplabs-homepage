import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";
import { MotionRow } from "./MotionRow";

/* Detail pages: the long product pages made for Coupang and Smart Store.
   The finished pages stand side by side, ten to a row, each one scrolling slowly through
   its own screen so the whole page reads at a glance, from the hook at the
   top to the buy button at the bottom. A pause button stops the motion,
   and reduced motion shows each page from its top without moving.
   Pressing a page opens it full size, to read from top to bottom. */
/* Pages run in category order: beauty, fashion, food and health,
   electronics, home and kitchen, then kids, pets and outdoors. */
export const detailGroups = [
  { id: "beauty", label: ["뷰티", "Beauty"] },
  { id: "fashion", label: ["패션·잡화", "Fashion"] },
  { id: "food", label: ["식품·건강", "Food & health"] },
  { id: "tech", label: ["디지털·가전", "Electronics"] },
  { id: "living", label: ["생활·주방", "Home & kitchen"] },
  { id: "family", label: ["유아·반려·레저", "Kids, pets & outdoors"] },
] as const;
type DetailGroup = (typeof detailGroups)[number]["id"];

type DetailPage = {
  id: string;
  group: DetailGroup;
  label: readonly [string, string];
  title: readonly [string, string];
  width: number;
  height: number;
  fullWidth: number;
  fullHeight: number;
  /** Section heights at 720 wide (files may be larger), when it is shown section by section. */
  sections?: readonly number[];
  /** Sections (counted from 1) followed by a short motion clip, as in the app. */
  motion?: readonly number[];
};

export const detailPages: readonly DetailPage[] = [
  { id: "renergie", group: "beauty" as DetailGroup, label: ["화장품", "Cosmetics"], title: ["랑콤 레네르지 콜라겐 리프트 크림", "Lancôme Rénergie collagen lift cream"], width: 320, height: 4320, fullWidth: 860, fullHeight: 11610 },
  { id: "ariel-mask", group: "beauty" as DetailGroup, label: ["마스크팩", "Sheet mask"], title: ["아리얼 엑스퍼트 펩타이드 콜라겐 레티놀 겔 마스크", "Ariel Expert peptide collagen retinol gel mask"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040 },
  { id: "corsa", group: "fashion" as DetailGroup, label: ["러닝화", "Running shoes"], title: ["벨타로 코르사 01 러닝화", "Veltaro Corsa 01 running shoes"], width: 320, height: 3631, fullWidth: 705, fullHeight: 8000, sections: [1286, 6884], motion: [1] },
  { id: "valdessi", group: "fashion" as DetailGroup, label: ["가방", "Bag"], title: ["발데시 노도 위빙백", "Valdessi Nodo woven bag"], width: 320, height: 3520, fullWidth: 860, fullHeight: 9460 },
  { id: "patek", group: "fashion" as DetailGroup, label: ["시계", "Watch"], title: ["파텍필립 곤돌로 여성 시계", "Patek Philippe Gondolo women's watch"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040 },
  { id: "maxmara", group: "fashion" as DetailGroup, label: ["코트", "Coat"], title: ["막스마라 벨트 코트", "Max Mara belted coat"], width: 320, height: 3600, fullWidth: 860, fullHeight: 9675 },
  { id: "gucci", group: "fashion" as DetailGroup, label: ["선글라스", "Sunglasses"], title: ["구찌 라운드 선글라스", "Gucci round sunglasses"], width: 320, height: 2560, fullWidth: 860, fullHeight: 6880 },
  { id: "stuart", group: "fashion" as DetailGroup, label: ["구두", "Shoes"], title: ["스튜어트 와이츠먼 스타시 뮬", "Stuart Weitzman Stacie mule"], width: 320, height: 2800, fullWidth: 860, fullHeight: 7525, sections: [1260, 720, 1080, 1080, 1080, 1080], motion: [1, 5] },
  { id: "seolhyang", group: "food" as DetailGroup, label: ["딸기", "Strawberries"], title: ["설향 딸기 500g", "Seolhyang strawberries, 500 g"], width: 320, height: 2560, fullWidth: 860, fullHeight: 6880, sections: [1260, 4500], motion: [1] },
  { id: "nesquik", group: "food" as DetailGroup, label: ["코코아", "Cocoa powder"], title: ["네스퀵 초콜릿 파우더", "Nesquik chocolate powder"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040, sections: [1260, 900, 1080, 900, 1080, 1080, 1080, 1080, 900, 720], motion: [5, 6] },
  { id: "centrum", group: "food" as DetailGroup, label: ["영양제", "Multivitamin"], title: ["센트룸 남녀 종합영양제", "Centrum multivitamins for men and women"], width: 320, height: 4400, fullWidth: 860, fullHeight: 11825 },
  { id: "monitor", group: "tech" as DetailGroup, label: ["모니터", "Monitor"], title: ["49인치 퀀텀닷 커브드 모니터", "49-inch quantum-dot curved monitor"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040 },
  { id: "earphone", group: "tech" as DetailGroup, label: ["이어폰", "Earphones"], title: ["아이리버 C타입 이어폰", "iriver USB-C earphones"], width: 320, height: 3600, fullWidth: 860, fullHeight: 9675, sections: [1260, 720, 1080, 1080, 1080, 1080, 900, 900], motion: [4, 5] },
  { id: "mijia-dryer", group: "tech" as DetailGroup, label: ["드라이어", "Hair dryer"], title: ["샤오미 미지아 H501 드라이어", "Xiaomi Mijia H501 hair dryer"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040, sections: [1260, 720, 1080, 1080, 1080, 1260, 1080, 1080, 720, 720], motion: [1, 3] },
  { id: "persil-baby", group: "living" as DetailGroup, label: ["세제", "Detergent"], title: ["퍼실 딥클린 엑스퍼트 베이비젤", "Persil Deep Clean Expert baby gel"], width: 320, height: 4400, fullWidth: 860, fullHeight: 11825 },
  { id: "ondam-pan", group: "living" as DetailGroup, label: ["프라이팬", "Frying pan"], title: ["온담 맥반석 후라이팬 22cm", "Ondam stone-coated frying pan, 22 cm"], width: 320, height: 4400, fullWidth: 860, fullHeight: 11825 },
  { id: "graybull-bedding", group: "living" as DetailGroup, label: ["침구", "Bedding"], title: ["그레이불 오가닉 호텔 침구", "Graybull organic hotel bedding"], width: 320, height: 4640, fullWidth: 860, fullHeight: 12470 },
  { id: "melloway-stroller", group: "family" as DetailGroup, label: ["유모차", "Stroller"], title: ["멜로웨이 휴대용 유모차 M2", "Melloway M2 travel stroller"], width: 320, height: 4400, fullWidth: 860, fullHeight: 11825 },
  { id: "realtree-redoak", group: "family" as DetailGroup, label: ["사료", "Dog food"], title: ["리얼트리 레드오크 하이퍼포먼스 사료", "Realtree Red Oak high-performance dog food"], width: 320, height: 4480, fullWidth: 860, fullHeight: 12040 },
  { id: "pineroam-tent", group: "family" as DetailGroup, label: ["텐트", "Tent"], title: ["파인로엄 원터치 팝업 텐트", "Pineroam one-touch pop-up tent"], width: 320, height: 4240, fullWidth: 860, fullHeight: 11395, sections: [1260, 720, 1080, 1080, 900, 1080, 900, 1080, 720, 720], motion: [5, 8] },
];

/* Ten screens fit a row on desktop; past ten the wall takes more rows. */
const wallPath = (id: string) => `/images/detail/${id}.webp`;
const fullPath = (id: string) => `/images/detail/${id}-full.webp`;
const sectionPath = (id: string, section: number) =>
  `/images/detail/${id}/${String(section).padStart(2, "0")}`;

/* Two rows of seven moving examples below the wall. The first seven are clips
   that sit inside their page, after the given section. The other seven pages
   are one long image, so pressing one opens its page with the clip on top.
   Opened from the wall, those pages stay exactly as they were made. All clips
   show the product without ad copy; that belongs to one-page motion. */
const motionPicks = [
  { id: "mijia-dryer", section: 1 },
  { id: "corsa", section: 1 },
  { id: "nesquik", section: 6 },
  { id: "seolhyang", section: 1 },
  { id: "pineroam-tent", section: 5 },
  { id: "stuart", section: 1 },
  { id: "earphone", section: 5 },
  { id: "persil-baby" },
  { id: "graybull-bedding" },
  { id: "realtree-redoak" },
  { id: "valdessi" },
  { id: "centrum" },
  { id: "melloway-stroller" },
  { id: "monitor" },
].map(({ id, section }) => {
  const base = section ? `${sectionPath(id, section)}-motion` : `/images/detail/${id}/motion`;
  return {
    index: detailPages.findIndex((page) => page.id === id),
    section: section ?? null,
    topClip: section ? null : base,
    clip: `${base}.mp4`,
    poster: `${base}.webp`,
  };
});

export function DetailShowcase() {
  const { t, language } = useI18n();
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const shown = detailPages;
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const viewer = useRef<HTMLDialogElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const pick = (pair: readonly [string, string]) => (language === "en" ? pair[1] : pair[0]);
  /* Section whose clip the page should open at; null opens it at the top. */
  const startAt = useRef<number | null>(null);
  /* Place in the motion row; null for a page opened from the wall. The viewer
     counts and turns through whichever set the page was opened from. */
  const [motionAt, setMotionAt] = useState<number | null>(null);
  const topClip = motionAt === null ? null : motionPicks[motionAt].topClip;
  const place = motionAt ?? open;
  const total = motionAt === null ? shown.length : motionPicks.length;
  const show = (index: number) => {
    setMotionAt(null);
    setOpen(index);
    if (!viewer.current?.open) viewer.current?.showModal();
  };
  const showMotion = (at: number) => {
    startAt.current = motionPicks[at].section;
    setMotionAt(at);
    setOpen(motionPicks[at].index);
    if (!viewer.current?.open) viewer.current?.showModal();
  };
  const turn = (step: number) => {
    if (place === null) return;
    const next = place + step;
    if (next < 0 || next >= total) return;
    if (motionAt === null) show(next);
    else showMotion(next);
  };
  // Each page starts reading from its top, or at the clip that was pressed.
  useEffect(() => {
    const list = reader.current;
    const clip =
      startAt.current === null
        ? null
        : list?.querySelector<HTMLElement>(`[data-section="${startAt.current}"]`);
    startAt.current = null;
    list?.scrollTo({
      top: clip
        ? list.scrollTop + clip.getBoundingClientRect().top - list.getBoundingClientRect().top
        : 0,
    });
  }, [open]);
  const page = open === null ? null : shown[open];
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
      <div
        className={
          "wrap detail-wall" +
          (shown.length > 10 ? " is-two-rows" : "") +
          (paused ? " is-paused" : "")
        }
      >
        <ul
          className="detail-pages"
          tabIndex={0}
          aria-label={t("상세페이지 사례 {count}개", { count: shown.length })}
          style={{ "--columns": Math.min(10, shown.length) } as CSSProperties}
        >
          {shown.map((item, index) => (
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
      <div className="motion-block" id="detail-motion">
        <header className="wrap motion-head">
          <h3>{t("상세페이지도 움직입니다.")}</h3>
          <p>
            {t(
              "광고 문구 없이 상품만 보여 주는 영상 사례 {count}개입니다. 누르면 영상과 상세페이지를 함께 볼 수 있습니다.",
              { count: motionPicks.length },
            )}
          </p>
        </header>
        <MotionRow
          items={motionPicks.map(({ index, clip, poster }) => ({
            id: shown[index].id,
            title: pick(shown[index].label),
            openLabel: t("{title} 상세페이지를 움직이는 장면부터 보기", {
              title: pick(shown[index].title),
            }),
            clip,
            poster,
            still: poster,
          }))}
          twoRows
          label={t("모션이 들어간 상세페이지 {count}개", { count: motionPicks.length })}
          pauseLabel={t("상세페이지 모션 멈추기")}
          playLabel={t("상세페이지 모션 재생")}
          suspended={open !== null}
          onOpen={showMotion}
        />
      </div>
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
        {page && place !== null && (
          <>
            <div className="detail-viewer-bar">
              <div>
                <h3 id="detail-viewer-title">{pick(page.title)}</h3>
                <p>
                  {pick(page.label)} · {place + 1} / {total}
                </p>
              </div>
              <div className="detail-viewer-actions">
                <button
                  type="button"
                  aria-label={t("이전 상세페이지")}
                  aria-disabled={place === 0}
                  onClick={() => turn(-1)}
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  aria-label={t("다음 상세페이지")}
                  aria-disabled={place === total - 1}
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
              {topClip && (
                <video
                  key={topClip}
                  src={`${topClip}.mp4`}
                  poster={`${topClip}.webp`}
                  width={720}
                  height={1280}
                  muted
                  loop
                  playsInline
                  autoPlay={!reducedMotion}
                  controls={reducedMotion}
                  preload="metadata"
                  aria-label={t("{title} 움직이는 장면", { title: pick(page.title) })}
                />
              )}
{page.sections ? (
                <div className="detail-viewer-sections" key={page.id}>
                  {page.sections.map((height, index) => {
                    const base = sectionPath(page.id, index + 1);
                    return (
                      <Fragment key={base}>
                        <img
                          src={`${base}.webp`}
                          alt={index === 0 ? t("{title} 상세페이지 전체", { title: pick(page.title) }) : ""}
                          width={720}
                          height={height}
                          decoding="async"
                          loading={index < 2 ? "eager" : "lazy"}
                        />
                        {page.motion?.includes(index + 1) && (
                          <video
                            data-section={index + 1}
                            src={`${base}-motion.mp4`}
                            poster={`${base}-motion.webp`}
                            width={720}
                            height={1280}
                            muted
                            loop
                            playsInline
                            autoPlay={!reducedMotion}
                            controls={reducedMotion}
                            preload="metadata"
                            aria-label={t("{title} 움직이는 장면", { title: pick(page.title) })}
                          />
                        )}
                      </Fragment>
                    );
                  })}
                </div>
              ) : (
                <img
                key={page.id}
                src={fullPath(page.id)}
                alt={t("{title} 상세페이지 전체", { title: pick(page.title) })}
                width={page.fullWidth}
                height={page.fullHeight}
                decoding="async"
              />
              )}
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
