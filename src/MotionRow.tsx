import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useI18n } from "./i18n";

/* A row (or two) of short silent clips. A clip is only downloaded and played
   while its card is on screen, so the page stays light on phones. With
   reduced motion or a data saver on, the cards show a still frame and nothing
   plays until the visitor opens one. */
export type MotionItem = {
  id: string;
  title: string;
  /** What a screen reader hears on the card. */
  openLabel: string;
  clip: string;
  poster: string;
  still: string;
  /** Small label beside the title; "모션" when left out. */
  tag?: string;
};

export function prefersStill() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches || connection?.saveData === true
  );
}

/* `playing` is false while the visitor has paused the row or has a clip open;
   the clip also stops whenever its card leaves the screen. */
function MotionClip({ item, playing }: { item: MotionItem; playing: boolean }) {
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
      src={item.clip}
      poster={item.poster}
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

export function MotionRow({
  items,
  label,
  pauseLabel,
  playLabel,
  suspended,
  twoRows = false,
  onOpen,
}: {
  items: readonly MotionItem[];
  label: string;
  pauseLabel: string;
  playLabel: string;
  /** True while a viewer covers the row. */
  suspended: boolean;
  /** Seven to a row on desktop, two rows to swipe through on phones. */
  twoRows?: boolean;
  onOpen: (index: number) => void;
}) {
  const { t } = useI18n();
  const [still] = useState(prefersStill);
  const [paused, setPaused] = useState(false);
  return (
    <>
      <ul className={"rail motion-rail" + (twoRows ? " is-two-rows" : "")} tabIndex={0} aria-label={label}>
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              className="rail-card"
              aria-haspopup="dialog"
              aria-label={item.openLabel}
              onClick={() => onOpen(index)}
            >
              <span className="single-frame">
                {still ? (
                  <img
                    src={item.still}
                    alt=""
                    width="720"
                    height="1280"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <MotionClip item={item} playing={!paused && !suspended} />
                )}
              </span>
              <span className="rail-foot">
                <strong>{item.title}</strong>
                <small>{item.tag ?? t("모션")}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!still && (
        <div className="wrap motion-actions">
          <button
            type="button"
            className="detail-toggle"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
            {paused ? playLabel : pauseLabel}
          </button>
        </div>
      )}
    </>
  );
}
