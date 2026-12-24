import { useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useI18n } from "./i18n";
import { MotionRow, prefersStill } from "./MotionRow";
import samples from "./motionSamples.json";

/* One-page ads in motion, with their headline, points and price. Each id names
   the clip, first frame and still in public/images/motion. */
const root = "/images/motion";

export function MotionShowcase() {
  const { t, language } = useI18n();
  const [open, setOpen] = useState<number | null>(null);
  const [still] = useState(prefersStill);
  const viewer = useRef<HTMLDialogElement>(null);
  const items = samples.map((sample) => {
    const title = sample.title[language === "en" ? 1 : 0];
    return {
      id: sample.id,
      title,
      openLabel: t("{title} 모션 광고 크게 보기", { title }),
      clip: `${root}/${sample.id}.mp4`,
      poster: `${root}/${sample.id}.webp`,
      still: `${root}/${sample.id}-still.webp`,
    };
  });
  const turn = (step: number) =>
    setOpen((current) =>
      current === null ? current : Math.max(0, Math.min(items.length - 1, current + step)),
    );
  const item = open === null ? null : items[open];

  return (
    <div className="motion-block" id="motion">
      <header className="wrap motion-head">
        <h3 id="motion-title">{t("만든 광고가 움직입니다.")}</h3>
        <p>
          {t("헤드카피부터 가격까지, 8초 안에 차례로 보여 줍니다. 사례 {count}편을 눌러서 크게 보세요.", {
            count: items.length,
          })}
        </p>
      </header>
      <MotionRow
        items={items}
        label={t("원페이지 모션 광고 {count}편", { count: items.length })}
        pauseLabel={t("원페이지 모션 멈추기")}
        playLabel={t("원페이지 모션 재생")}
        suspended={open !== null}
        onOpen={(index) => {
          setOpen(index);
          if (!viewer.current?.open) viewer.current?.showModal();
        }}
      />
      <div className="wrap motion-order">
        <a className="final-button" href="/order/">
          {t("내 상품으로 제작 맡기기")}
          <ArrowUpRight size={18} aria-hidden="true" />
        </a>
        <p>{t("1편 49,500원 · 부가세 포함 · 3영업일")}</p>
      </div>
      <p className="wrap sample-note">
        {t(
          "AI로 만든 샘플이며 고객사 의뢰작이 아닙니다. 광고 속 가격·혜택은 예시입니다. 앱에서 직접 만드는 원페이지 모션은 출시 준비 중입니다.",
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
        {item && open !== null && (
          <div className="viewer-inner">
            <header>
              <div>
                <small>{t("원페이지 모션 샘플")}</small>
                <h2 id="motion-viewer-title">{item.title}</h2>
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
                key={item.id}
                src={item.clip}
                poster={still ? item.still : item.poster}
                width={720}
                height={1280}
                muted
                loop
                playsInline
                controls
                autoPlay={!still}
                preload={still ? "none" : "auto"}
                aria-label={t("{title} 움직이는 장면", { title: item.title })}
              />
            </div>
            <div className="viewer-pagination">
              <button
                type="button"
                aria-disabled={open === 0}
                aria-label={t("이전 모션 광고")}
                onClick={() => turn(-1)}
              >
                <ChevronLeft size={20} />
              </button>
              <span aria-live="polite">
                {open + 1} / {items.length}
              </span>
              <button
                type="button"
                aria-disabled={open === items.length - 1}
                aria-label={t("다음 모션 광고")}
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
