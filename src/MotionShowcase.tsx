import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { useI18n } from "./i18n";
import samples from "./motionSamples.json";

/* One-page ads that move: short silent clips, shown as samples below the
   still one-page ads. A clip is only downloaded and played while its card is
   on screen, so the page stays light on phones. With reduced motion or a
   data saver on, the cards show the finished frame and nothing plays until
   the visitor opens a clip and presses play. */
const root = "/images/motion";
const clipPath = (id: string) => `${root}/${id}.mp4`;
const posterPath = (id: string) => `${root}/${id}.webp`;
const stillPath = (id: string) => `${root}/${id}-still.webp`;

function prefersStill() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches || connection?.saveData === true
  );
}

/* A card's clip. `playing` is false while the visitor has paused the row or
   has a sample open; the clip also stops whenever the card leaves the screen. */
function MotionClip({ id, playing }: { id: string; playing: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // Browsers may refuse to play (battery saver): the poster simply stays.
    if (inView && playing) element.play().catch(() => {});
    else element.pause();
  }, [inView, playing]);
  return (
    <video
      ref={video}
      src={clipPath(id)}
      poster={posterPath(id)}
      width={720}
      height={1280}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}

export function MotionShowcase() {
  const { t, language } = useI18n();
  const [still] = useState(prefersStill);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const rail = useRef<HTMLUListElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const pick = (pair: string[]) => (language === "en" ? pair[1] : pair[0]);

  const [edge, setEdge] = useState({ start: true, end: false });
  const measure = useCallback(() => {
    const list = rail.current;
    if (!list) return;
    setEdge({
      start: list.scrollLeft < 8,
      end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 8,
    });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);
  const move = (direction: number) => {
    const list = rail.current;
    const card = list?.children[0] as HTMLElement | undefined;
    const next = list?.children[1] as HTMLElement | undefined;
    if (!list || !card || !next) return;
    list.scrollBy({
      left: direction * (next.offsetLeft - card.offsetLeft),
      behavior: still ? "auto" : "smooth",
    });
  };

  const show = (index: number) => {
    setOpen(index);
    if (!viewer.current?.open) viewer.current?.showModal();
  };
  const turn = (step: number) =>
    setOpen((current) =>
      current === null ? current : Math.max(0, Math.min(samples.length - 1, current + step)),
    );
  const sample = open === null ? null : samples[open];

  return (
    <div className="motion-block" id="motion">
      <header className="wrap motion-head">
        <h3 id="motion-title">{t("움직이면 한 번 더 봅니다.")}</h3>
        <p>
          {t(
            "원페이지 광고에 움직임을 더했습니다. AI로 만든 8초 안팎의 샘플 {count}편이며, 고객사 의뢰작이 아닙니다. 눌러서 크게 볼 수 있습니다.",
            { count: samples.length },
          )}
        </p>
      </header>
      <ul
        ref={rail}
        className="rail motion-rail"
        tabIndex={0}
        aria-label={t("모션 샘플 {count}편", { count: samples.length })}
        onScroll={measure}
      >
        {samples.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              className="rail-card"
              aria-haspopup="dialog"
              aria-label={t("{title} 모션 샘플 크게 보기", { title: pick(item.title) })}
              onClick={() => show(index)}
            >
              <span className="single-frame">
                {still ? (
                  <img
                    src={stillPath(item.id)}
                    alt=""
                    width="720"
                    height="1280"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <MotionClip id={item.id} playing={!paused && open === null} />
                )}
                {still && (
                  <span className="zoom-mark" aria-hidden="true">
                    <Play size={15} />
                  </span>
                )}
              </span>
              <span className="rail-foot">
                <strong>{pick(item.title)}</strong>
                <small>
                  <b className="motion-badge">{t("샘플")}</b> {pick(item.style)}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="wrap rail-controls">
        {!still && (
          <button
            type="button"
            className="detail-toggle motion-toggle"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
            {paused ? t("모션 샘플 재생") : t("모션 샘플 멈추기")}
          </button>
        )}
        <div className="rail-buttons">
          <button
            type="button"
            aria-label={t("이전 모션 샘플")}
            aria-disabled={edge.start}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            aria-label={t("다음 모션 샘플")}
            aria-disabled={edge.end}
            onClick={() => move(1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <p className="wrap sample-note">
        {t(
          "영상 속 브랜드·가격·혜택은 예시이며, 해당 브랜드의 공식 광고나 실제 판매 조건이 아닙니다. 앱에서 직접 만드는 모션 기능은 출시를 준비하고 있습니다.",
        )}
      </p>
      <dialog
        ref={viewer}
        className="motion-viewer"
        aria-labelledby="motion-viewer-title"
        onClose={() => setOpen(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) viewer.current?.close();
        }}
      >
        {sample && open !== null && (
          <div className="viewer-inner">
            <header>
              <div>
                <small>
                  {t("모션 샘플")} · {pick(sample.style)}
                </small>
                <h2 id="motion-viewer-title">{pick(sample.title)}</h2>
              </div>
              <button
                type="button"
                autoFocus
                aria-label={t("사례 닫기")}
                onClick={() => viewer.current?.close()}
              >
                <X size={22} />
              </button>
            </header>
            <div className="viewer-picture">
              <video
                key={sample.id}
                src={clipPath(sample.id)}
                poster={still ? stillPath(sample.id) : posterPath(sample.id)}
                width={720}
                height={1280}
                muted
                loop
                playsInline
                controls
                autoPlay={!still}
                preload={still ? "none" : "auto"}
                aria-label={t("{title} 움직이는 장면", { title: pick(sample.title) })}
              />
            </div>
            <div className="viewer-pagination">
              <button
                type="button"
                aria-disabled={open === 0}
                aria-label={t("이전 모션 샘플")}
                onClick={() => turn(-1)}
              >
                <ChevronLeft size={20} />
              </button>
              <span aria-live="polite">
                {open + 1} / {samples.length}
              </span>
              <button
                type="button"
                aria-disabled={open === samples.length - 1}
                aria-label={t("다음 모션 샘플")}
                onClick={() => turn(1)}
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
