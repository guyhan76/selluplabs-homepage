import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Maximize2,
  RotateCcw,
  X,
} from "lucide-react";
import { useI18n } from "./i18n";
import { StartButton, StartHint, StartLabel } from "./start";
import { GeneratedShowcase } from "./GeneratedShowcase";
import { DetailShowcase, detailPages } from "./DetailShowcase";
import { MotionShowcase } from "./MotionShowcase";
import {
  allExamples,
  generatedCategories,
  totalExamples,
} from "./generatedExamples";
import series from "./campaigns.json";
import singles from "./onePageCampaigns.json";

const assetRoot = "/images/campaigns";
const cardPath = (id: string, card: number | "cover") =>
  `${assetRoot}/${id}/${card}.webp`;
const singlePath = (id: string, preview = false) =>
  `${assetRoot}/single/${id}${preview ? "-sm" : ""}.webp`;

/* Finished one-page ads that lead the first screen, left to right; the
   middle one leads in front. */
const heroIds = ["smart-tv", "running-shoe", "down-coat"] as const;
/* Packaging ads shown up front: the first two of each category,
   interleaved so every kind of packaging appears in the first five. */
const packagingPicks = allExamples.slice(0, generatedCategories.length * 2);

/* The original product photo each hero ad was made from, shown on the
   input side of the card before it turns over. Ads without one show a
   camera placeholder instead. */
const heroSourcePhotos: Partial<Record<string, string>> = {
  "running-shoe": `${assetRoot}/single/running-shoe-source.webp`,
};

const heroAds = heroIds
  .map((id) => singles.findIndex((example) => example.id === id))
  .filter((index) => index >= 0);

/* The first screen plays one short scene: the lead card shows the input
   (a photo and a few details), turns over in 3D into the finished ad, and
   the two side ads fan out behind it. It waits for the lead image so the
   card never turns over onto a blank face, and skips straight to the
   finished state when the visitor prefers reduced motion. */
type HeroPhase = "input" | "making" | "done";
const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useHeroReveal() {
  const reduced = useRef(prefersReducedMotion()).current;
  const [phase, setPhase] = useState<HeroPhase>(reduced ? "done" : "input");
  const [ready, setReady] = useState(false);
  const [run, setRun] = useState(0);
  const [percent, setPercent] = useState(0);
  // Never hold the scene for longer than this if the image is slow.
  useEffect(() => {
    const fallback = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(fallback);
  }, []);
  /* The bar counts up from 0 to 99% over a few seconds, easing out so the
     last stretch is easy to follow; reaching 99% turns the card over and
     brings in all three finished ads. */
  useEffect(() => {
    if (reduced || !ready) return;
    const fillTime = 3600;
    let frame = 0;
    setPhase("input");
    setPercent(0);
    const start = window.setTimeout(() => {
      setPhase("making");
      const began = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - began) / fillTime);
        const eased = 1 - (1 - progress) ** 2;
        setPercent(Math.round(eased * 99));
        if (progress < 1) frame = requestAnimationFrame(tick);
        else setPhase("done");
      };
      frame = requestAnimationFrame(tick);
    }, 700);
    return () => {
      window.clearTimeout(start);
      cancelAnimationFrame(frame);
    };
  }, [reduced, ready, run]);
  const markReady = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth > 0) setReady(true);
  }, []);
  return {
    phase,
    percent,
    reduced,
    markReady,
    onLoad: () => setReady(true),
    skip: () => setPhase("done"),
    replay: () => setRun((count) => count + 1),
  };
}

type Selection =
  | { kind: "single"; index: number }
  | { kind: "series"; index: number; card: number }
  | { kind: "packaging"; index: number };

/* A horizontally scrolling, snap-aligned list. The index follows the
   scroll position once scrolling settles, so touch swipes, trackpads,
   buttons and keys agree without fighting an animation in progress. */
/* `paged` rails can show several cards at once (the desktop carousel): they
   also report how many fit, so the counter can name the range on screen. */
function useRail(
  rail: RefObject<HTMLUListElement | null>,
  count: number,
  paged = false,
) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(1);
  const target = useRef(0);
  const settle = useRef<number | undefined>(undefined);
  const step = useCallback(() => {
    const list = rail.current;
    const first = list?.children[0] as HTMLElement | undefined;
    const second = list?.children[1] as HTMLElement | undefined;
    if (!first) return 1;
    return second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
  }, [rail]);
  const fit = useCallback(() => {
    const list = rail.current;
    if (!paged || !list) return 1;
    return Math.max(1, Math.min(count, Math.round(list.clientWidth / step())));
  }, [rail, paged, count, step]);
  const measure = useCallback(() => {
    const list = rail.current;
    if (!list || count < 1) return;
    setVisible(fit());
    const end = list.scrollLeft + list.clientWidth >= list.scrollWidth - 4;
    const next = end
      ? count - 1
      : Math.max(0, Math.min(count - 1, Math.round(list.scrollLeft / step())));
    target.current = next;
    setIndex(next);
  }, [rail, count, step, fit]);
  const onScroll = useCallback(() => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(measure, 90);
  }, [measure]);
  useEffect(() => () => window.clearTimeout(settle.current), []);
  const reset = useCallback(() => {
    window.clearTimeout(settle.current);
    rail.current?.scrollTo({ left: 0 });
    target.current = 0;
    setIndex(0);
    setVisible(fit());
  }, [rail, fit]);
  useEffect(() => {
    if (!paged) return;
    const update = () => setVisible(fit());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [paged, fit]);
  const go = useCallback(
    (next: number) => {
      const list = rail.current;
      if (!list) return;
      const shown = fit();
      setVisible(shown);
      next = Math.max(0, Math.min(count - shown, next));
      target.current = next;
      setIndex(next);
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      list.scrollTo({
        left: next * step(),
        behavior: reduce ? "auto" : "smooth",
      });
    },
    [rail, count, step, fit],
  );
  const move = (direction: number) =>
    go(Math.min(target.current, count - fit()) + direction);
  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  };
  /* First card on screen, counted from 0, and the last one, counted from 1. */
  const first = Math.max(0, Math.min(index, count - visible));
  const last = Math.min(count, first + visible);
  return { index, first, last, reset, move, onScroll, onKeyDown };
}

export function CampaignShowcase({ onPreview }: { onPreview: () => void }) {
  const { t, language } = useI18n();
  const lang = language === "ko" ? 0 : 1;
  const [selection, setSelection] = useState<Selection | null>(null);
  const [singleView, setSingleView] = useState<"rail" | "grid">("rail");
  const [activeSeries, setActiveSeries] = useState(0);
  const [packagingView, setPackagingView] = useState<"rail" | "all">("rail");
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const singleRail = useRef<HTMLUListElement>(null);
  const seriesRail = useRef<HTMLUListElement>(null);
  const packagingRail = useRef<HTMLUListElement>(null);
  const packagingNav = useRail(packagingRail, packagingPicks.length);
  const singleNav = useRail(singleRail, singles.length);
  const campaign = series[activeSeries];
  const seriesNav = useRail(seriesRail, campaign.cards, true);
  const reveal = useHeroReveal();

  // Each campaign starts again from its first card.
  const resetSeries = seriesNav.reset;
  useEffect(resetSeries, [activeSeries, resetSeries]);
  // Direct links to #onepage, #motion, #carousel, #detail or #packaging land on the section once the
  // client-rendered gallery exists.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (["onepage", "motion", "carousel", "detail", "packaging"].includes(id))
      document.getElementById(id)?.scrollIntoView();
  }, []);

  const open = (next: Selection) => {
    setSelection(next);
    if (!dialog.current?.open) dialog.current?.showModal();
  };
  const turn = (step: number) =>
    setSelection((current) => {
      if (!current) return current;
      if (current.kind !== "series") {
        const last =
          (current.kind === "single" ? singles : packagingPicks).length - 1;
        return {
          ...current,
          index: Math.max(0, Math.min(last, current.index + step)),
        };
      }
      const total = series[current.index].cards;
      return {
        ...current,
        card: Math.max(1, Math.min(total, current.card + step)),
      };
    });
  const viewing =
    selection &&
    (selection.kind === "single"
      ? {
          title: singles[selection.index].title[lang],
          src: singlePath(singles[selection.index].id),
          position: selection.index + 1,
          total: singles.length,
          alt: t("{title} 원페이지 광고", {
            title: singles[selection.index].title[lang],
          }),
          label: t("원페이지 광고 이미지"),
          previous: t("이전 광고"),
          next: t("다음 광고"),
        }
      : selection.kind === "packaging"
        ? {
            title: t(packagingPicks[selection.index].title),
            src: packagingPicks[selection.index].src,
            position: selection.index + 1,
            total: packagingPicks.length,
            alt: t(packagingPicks[selection.index].alt),
            label: t("포장재 광고 이미지"),
            previous: t("이전 광고"),
            next: t("다음 광고"),
          }
        : {
          title: series[selection.index].title[lang],
          src: cardPath(series[selection.index].id, selection.card),
          position: selection.card,
          total: series[selection.index].cards,
          alt: t("{title} 광고 {card}번째 이미지", {
            title: series[selection.index].title[lang],
            card: selection.card,
          }),
          label: t("캐러셀 광고 이미지"),
          previous: t("이전 카드"),
          next: t("다음 카드"),
        });
  const stage = (card: number, total: number) =>
    card === 1
      ? t("첫 장 · 시선 끌기")
      : card === total
        ? t("마지막 장 · 행동 유도")
        : t("본문 · 특징 설명");

  return (
    <>
      <section id="home" className="campaign-hero" aria-labelledby="hero-title">
        <div className="wrap campaign-intro">
          <p className="product-signature">
            <img
              src="/images/aiadcast-logo-light.webp"
              alt="aiadcast"
              width="1132"
              height="179"
              fetchPriority="high"
            />
          </p>
          <h1 id="hero-title">{t("사진을 광고로 바꾸세요.")}</h1>
          <p className="campaign-description">
            {t("원페이지 광고는 3분, 캐러셀은 5분이면 완성됩니다.")}
            <br />
            {t("상세페이지도 디자이너 없이 만드세요.")}
          </p>
          <StartButton className="studio-button">
            <StartLabel />
          </StartButton>
          <StartHint />
          <p className="hero-facts">
            {t("이미지 1장 1,990원(월 베이직 기준) · 상업적 이용 가능")}
          </p>
        </div>
        <figure className="hero-stage">
          <ul className={`hero-ads is-${reveal.phase}`}>
            {heroAds.map((index, position) => {
              const example = singles[index];
              const lead = position === 1;
              const ad = (
                <button
                  type="button"
                  className="hero-ad"
                  aria-haspopup="dialog"
                  aria-label={t("{title} 원페이지 광고 크게 보기", {
                    title: example.title[lang],
                  })}
                  onClick={() => open({ kind: "single", index })}
                >
                  <img
                    ref={lead ? reveal.markReady : undefined}
                    src={singlePath(example.id, !lead)}
                    alt=""
                    width={lead ? 1080 : 300}
                    height={lead ? 1920 : 533}
                    fetchPriority={lead ? "high" : "auto"}
                    decoding="async"
                    onLoad={lead ? reveal.onLoad : undefined}
                  />
                </button>
              );
              return (
                <li key={example.id} className={lead ? "is-lead" : "is-side"}>
                  {lead ? (
                    <div className="hero-flip">
                      {/* The input side of the card: decorative, so a tap
                          on it simply jumps to the finished ad. */}
                      <div
                        className="hero-input"
                        aria-hidden="true"
                        onClick={reveal.skip}
                      >
                        {/* The supplied logo as a background, keeping the
                            card's single <img> for the finished ad. */}
                        <span className="hero-input-brand" />
                        {heroSourcePhotos[example.id] ? (
                          /* A background image, not an <img>, so the lead
                             card still holds exactly one image: the ad. */
                          <span
                            className="hero-input-photo has-photo"
                            style={{
                              backgroundImage: `url(${heroSourcePhotos[example.id]})`,
                            }}
                          >
                            <small>
                              <Camera size={13} strokeWidth={2} />
                              {t("원본 사진")}
                            </small>
                          </span>
                        ) : (
                          <span className="hero-input-photo">
                            <Camera size={30} strokeWidth={1.6} />
                            <small>{t("상품 사진 1장")}</small>
                          </span>
                        )}
                        <span className="hero-input-field">
                          <small>{t("상품명")}</small>
                          <strong>{example.title[lang]}</strong>
                        </span>
                        <span className="hero-input-field">
                          <small>{t("비율")}</small>
                          <strong>9:16</strong>
                        </span>
                        <span className="hero-input-progress">
                          <span
                            style={{ width: `${Math.max(4, reveal.percent)}%` }}
                          />
                        </span>
                        <span className="hero-input-status">
                          <span>
                            {reveal.phase === "input"
                              ? t("사진과 설명 입력")
                              : t("광고 만드는 중")}
                          </span>
                          <strong>{reveal.percent}%</strong>
                        </span>
                      </div>
                      {ad}
                    </div>
                  ) : (
                    ad
                  )}
                </li>
              );
            })}
          </ul>
          <figcaption className="hero-caption">
            {t("aiadcast로 만든 실제 광고입니다. 눌러서 크게 보세요.")}
            {!reveal.reduced && (
              <button
                type="button"
                className="hero-replay"
                aria-label={t("광고가 만들어지는 장면 다시 보기")}
                onClick={reveal.replay}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {t("다시 보기")}
              </button>
            )}
          </figcaption>
        </figure>
      </section>
      <div id="cases">
        <nav
          className="format-links"
          id="service"
          aria-label={t("광고 형식 선택")}
        >
          <a href="#onepage">
            {t("원페이지 사례")}{" "}
            <span>{t("{count}장", { count: singles.length })}</span>
          </a>
          <a href="#packaging">
            {t("포장재 사례")}{" "}
            <span>{t("{count}장", { count: totalExamples })}</span>
          </a>
          <a href="#carousel">
            {t("캐러셀 사례")}{" "}
            <span>{t("{count}세트", { count: series.length })}</span>
          </a>
          <a href="#detail">
            {t("상세페이지 사례")}{" "}
            <span>{t("{count}개", { count: detailPages.length })}</span>
          </a>
          <a href="#shortform">{t("숏폼 대행")}</a>
        </nav>

        <section
          className="format-section"
          id="onepage"
          aria-labelledby="onepage-title"
        >
          <header className="wrap format-head">
            <p className="format-eyebrow">{t("원페이지 광고")}</p>
            <h2 id="onepage-title">{t("한 장에 다 담습니다.")}</h2>
            <p>
              {t(
                "제품, 핵심 문구, 가격과 구매 안내를 한 장에 배치합니다. 실제 사례 {count}장을 넘겨보고 눌러서 크게 확인하세요.",
                { count: singles.length },
              )}
            </p>
            <StartButton className="plain-action" page="create">
              {t("원페이지 만들기")} <ArrowUpRight size={17} />
            </StartButton>
          </header>

          {singleView === "rail" ? (
            <>
              <ul
                ref={singleRail}
                className="rail single-rail"
                tabIndex={0}
                aria-label={t("원페이지 광고 {count}장", {
                  count: singles.length,
                })}
                onScroll={singleNav.onScroll}
                onKeyDown={singleNav.onKeyDown}
              >
                {singles.map((example, index) => (
                  <li key={example.id}>
                    <button
                      type="button"
                      className="rail-card"
                      aria-haspopup="dialog"
                      onClick={() => open({ kind: "single", index })}
                    >
                      <span className="single-frame">
                        <img
                          src={singlePath(example.id, true)}
                          alt=""
                          width="300"
                          height="533"
                          loading={index < 5 ? "eager" : "lazy"}
                          decoding="async"
                        />
                        <span className="zoom-mark" aria-hidden="true">
                          <Maximize2 size={15} />
                        </span>
                      </span>
                      <span className="rail-foot">
                        <strong>{example.title[lang]}</strong>
                        <small>
                          {example.kind === "product"
                            ? t("상품")
                            : t("서비스")}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="wrap rail-controls">
                <span className="rail-count" aria-live="polite">
                  {singleNav.index + 1} / {singles.length}
                </span>
                <div className="rail-buttons">
                  <button
                    type="button"
                    aria-label={t("이전 원페이지 광고")}
                    aria-disabled={singleNav.index === 0}
                    onClick={() => singleNav.move(-1)}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label={t("다음 원페이지 광고")}
                    aria-disabled={singleNav.index === singles.length - 1}
                    onClick={() => singleNav.move(1)}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="wrap">
              <ul className="single-grid">
                {singles.map((example, index) => (
                  <li key={example.id}>
                    <button
                      type="button"
                      className="rail-card"
                      aria-haspopup="dialog"
                      onClick={() => open({ kind: "single", index })}
                    >
                      <span className="single-frame">
                        <img
                          src={singlePath(example.id, true)}
                          alt=""
                          width="300"
                          height="533"
                          loading="lazy"
                          decoding="async"
                        />
                      </span>
                      <span className="rail-foot">
                        <strong>{example.title[lang]}</strong>
                        <small>
                          {example.kind === "product"
                            ? t("상품")
                            : t("서비스")}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="wrap collection-actions">
            <button
              type="button"
              className="collection-pill"
              aria-pressed={singleView === "grid"}
              onClick={() =>
                setSingleView(singleView === "grid" ? "rail" : "grid")
              }
            >
              <LayoutGrid size={16} aria-hidden="true" />
              {singleView === "grid"
                ? t("넘겨보기로 돌아가기")
                : t("{count}장 한눈에 보기", { count: singles.length })}
            </button>
          </div>
          <MotionShowcase />
        </section>

        <section
          className="format-section packaging-section"
          id="packaging"
          aria-labelledby="packaging-title"
        >
          <header className="wrap format-head">
            <p className="format-eyebrow">{t("포장재 광고")}</p>
            <h2 id="packaging-title">{t("박스부터 용기까지.")}</h2>
            <p>
              {t(
                "박스, 쇼핑백, 스티커, 파우치, 용기 사진으로 상세페이지와 홍보 이미지를 만듭니다. {categories}개 카테고리 실제 사례 {count}장을 확인하세요.",
                { categories: generatedCategories.length, count: totalExamples },
              )}
            </p>
            <StartButton className="plain-action" page="create">
              {t("포장재 광고 만들기")} <ArrowUpRight size={17} />
            </StartButton>
          </header>

          {packagingView === "rail" ? (
            <>
              <ul
                ref={packagingRail}
                className="rail packaging-rail"
                tabIndex={0}
                aria-label={t("포장재 대표 사례 {count}장", {
                  count: packagingPicks.length,
                })}
                onScroll={packagingNav.onScroll}
                onKeyDown={packagingNav.onKeyDown}
              >
                {packagingPicks.map((example, index) => (
                  <li key={example.id}>
                    <button
                      type="button"
                      className="rail-card"
                      aria-haspopup="dialog"
                      aria-label={t("{title} 이미지 크게 보기", {
                        title: t(example.title),
                      })}
                      onClick={() => open({ kind: "packaging", index })}
                    >
                      <span className="single-frame">
                        <img
                          src={example.thumbnail}
                          alt=""
                          width={example.width}
                          height={example.height}
                          loading={index < 5 ? "eager" : "lazy"}
                          decoding="async"
                        />
                        <span className="zoom-mark" aria-hidden="true">
                          <Maximize2 size={15} />
                        </span>
                      </span>
                      <span className="rail-foot">
                        <strong>{t(example.title)}</strong>
                        <small>{t(example.categoryName)}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="wrap rail-controls">
                <span className="rail-count" aria-live="polite">
                  {packagingNav.index + 1} / {packagingPicks.length}
                </span>
                <div className="rail-buttons">
                  <button
                    type="button"
                    aria-label={t("이전 포장재 광고")}
                    aria-disabled={packagingNav.index === 0}
                    onClick={() => packagingNav.move(-1)}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label={t("다음 포장재 광고")}
                    aria-disabled={
                      packagingNav.index === packagingPicks.length - 1
                    }
                    onClick={() => packagingNav.move(1)}
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="wrap packaging-archive">
              <GeneratedShowcase />
            </div>
          )}
          <div className="wrap collection-actions">
            <button
              type="button"
              className="collection-pill"
              aria-pressed={packagingView === "all"}
              onClick={() => {
                setPackagingView(packagingView === "all" ? "rail" : "all");
                if (packagingView === "all")
                  document
                    .getElementById("packaging")
                    ?.scrollIntoView({ block: "start" });
              }}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              {packagingView === "all"
                ? t("넘겨보기로 돌아가기")
                : t("{count}장 모두 보기", { count: totalExamples })}
            </button>
          </div>
        </section>

        <section
          className="format-section series-section"
          id="carousel"
          aria-labelledby="carousel-title"
        >
          <header className="wrap format-head">
            <p className="format-eyebrow">{t("캐러셀 광고")}</p>
            <h2 id="carousel-title">{t("넘길수록 설득합니다.")}</h2>
            <p>
              {t(
                "첫 장에서 시선을 끌고, 마지막 장에서 구매나 상담으로 안내합니다. 캠페인을 골라 처음부터 끝까지 넘겨보세요.",
              )}
            </p>
            <StartButton className="plain-action" page="carousel">
              {t("캐러셀 만들기")} <ArrowUpRight size={17} />
            </StartButton>
          </header>
          <div className="wrap series-layout">
          <div className="series-picker">
            <ul
              className="campaign-picker"
              aria-label={t("캐러셀 캠페인 {count}세트", {
                count: series.length,
              })}
            >
              {series.map((example, index) => (
                <li key={example.id}>
                  <button
                    type="button"
                    aria-pressed={index === activeSeries}
                    aria-controls="carousel-cards"
                    onClick={() => setActiveSeries(index)}
                  >
                    <img
                      src={cardPath(example.id, "cover")}
                      alt=""
                      width="360"
                      height="450"
                      loading="lazy"
                      decoding="async"
                    />
                    <span>
                      <small>{example.category[lang]}</small>
                      <strong>{example.title[lang]}</strong>
                    </span>
                    <span className="card-total">
                      {t("{count}장", { count: example.cards })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {/* Desktop: the cards side by side. Mobile: inside a phone, one at a time. */}
          <div className="phone-stage">
          <span className="phone-island" aria-hidden="true" />
          <ul
            ref={seriesRail}
            id="carousel-cards"
            className="rail series-rail"
            tabIndex={0}
            aria-label={t("{title} 캐러셀 {count}장", {
              title: campaign.title[lang],
              count: campaign.cards,
            })}
            onScroll={seriesNav.onScroll}
            onKeyDown={seriesNav.onKeyDown}
            /* Inside the phone a swipe turns exactly one card, as on a
               feed; vertical moves are left to the page. */
            onTouchStart={(e) => {
              swipe.current = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
              };
            }}
            onTouchCancel={() => {
              swipe.current = null;
            }}
            onTouchEnd={(e) => {
              if (!swipe.current) return;
              const dx = e.changedTouches[0].clientX - swipe.current.x,
                dy = e.changedTouches[0].clientY - swipe.current.y;
              swipe.current = null;
              if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy))
                seriesNav.move(dx < 0 ? 1 : -1);
            }}
          >
            {Array.from({ length: campaign.cards }, (_, offset) => {
              const card = offset + 1;
              return (
                <li key={`${campaign.id}-${card}`}>
                  <button
                    type="button"
                    className="rail-card"
                    aria-haspopup="dialog"
                    onClick={() =>
                      open({ kind: "series", index: activeSeries, card })
                    }
                  >
                    <span className="series-frame">
                      <img
                        src={cardPath(campaign.id, card)}
                        alt={t("{title} 광고 {card}번째 이미지", {
                          title: campaign.title[lang],
                          card,
                        })}
                        width="1080"
                        height="1350"
                        loading={card < 4 ? "eager" : "lazy"}
                        decoding="async"
                      />
                    </span>
                    <span className="rail-foot stage-foot">
                      <b>{card}</b>
                      <small>{stage(card, campaign.cards)}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {/* On desktop four cards fit side by side; arrows only when more. */}
          <div
            className="wrap rail-controls"
            data-fits={campaign.cards <= 4 ? "true" : undefined}
          >
            <span className="rail-count" aria-live="polite">
              {seriesNav.last - seriesNav.first > 1
                ? `${seriesNav.first + 1}–${seriesNav.last}`
                : seriesNav.first + 1}{" "}
              / {campaign.cards}
            </span>
            <div className="rail-buttons">
              <button
                type="button"
                aria-label={t("캐러셀 이전 장")}
                aria-disabled={seriesNav.first === 0}
                onClick={() => seriesNav.move(-1)}
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                aria-label={t("캐러셀 다음 장")}
                aria-disabled={seriesNav.last === campaign.cards}
                onClick={() => seriesNav.move(1)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
          </div>
          </div>
          <p className="wrap sample-note">
            {t(
              "aiadcast 제작 예시입니다. 이미지 속 브랜드·가격·혜택은 예시의 일부입니다.",
            )}
          </p>
        </section>

        <DetailShowcase />
      </div>
      <div className="wrap app-preview-link">
        <button className="plain-action" type="button" onClick={onPreview}>
          {t("모바일 앱 살펴보기")} <ArrowRight size={17} />
        </button>
      </div>
      <dialog
        ref={dialog}
        className={
          "campaign-viewer" +
          (selection && selection.kind !== "series" ? " is-single" : "")
        }
        aria-labelledby="campaign-viewer-title"
        onClose={() => setSelection(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            turn(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {viewing && (
          <div className="viewer-inner">
            <header>
              <div>
                <small>{viewing.label}</small>
                <h2 id="campaign-viewer-title">{viewing.title}</h2>
              </div>
              <button
                type="button"
                autoFocus
                aria-label={t("사례 닫기")}
                onClick={() => dialog.current?.close()}
              >
                <X size={22} />
              </button>
            </header>
            <div
              className="viewer-picture"
              onTouchStart={(e) => {
                touch.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }}
              onTouchCancel={() => {
                touch.current = null;
              }}
              onTouchEnd={(e) => {
                if (!touch.current) return;
                const dx = e.changedTouches[0].clientX - touch.current.x,
                  dy = e.changedTouches[0].clientY - touch.current.y;
                touch.current = null;
                if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4)
                  turn(dx < 0 ? 1 : -1);
              }}
            >
              <img
                src={viewing.src}
                alt={viewing.alt}
              />
            </div>
            <div className="viewer-pagination">
              <button
                type="button"
                aria-disabled={viewing.position === 1}
                aria-label={viewing.previous}
                onClick={() => turn(-1)}
              >
                <ChevronLeft size={20} />
              </button>
              <span aria-live="polite">
                {viewing.position} / {viewing.total}
              </span>
              <button
                type="button"
                aria-disabled={viewing.position === viewing.total}
                aria-label={viewing.next}
                onClick={() => turn(1)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
