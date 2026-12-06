import { useEffect, useRef, useState } from "react";
import { Maximize2, Move3d } from "lucide-react";
import { useI18n } from "./i18n";
import { generatedCategories } from "./generatedExamples";
import type { PackagingKind, PackagingScene } from "./packagingScene";

/* One model per packaging category, paired with that category's first
   real ad (the same ad that leads the featured rail). */
const stageItems = generatedCategories.map((category) => ({
  kind: category.id as PackagingKind,
  name: category.name,
  example: category.examples[0],
}));

type Status = "idle" | "loading" | "ready" | "failed";

const supportsWebGL = () => {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
};

export function PackagingStage({ onOpen }: { onOpen: (index: number) => void }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<PackagingScene | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  // three.js is fetched only when the stage comes near the screen.
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    if (!supportsWebGL()) {
      setStatus("failed");
      return;
    }
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setStatus("loading");
        import("./packagingScene")
          .then(({ createPackagingScene }) => {
            if (cancelled || !canvas.current) return;
            const reducedMotion = window.matchMedia(
              "(prefers-reduced-motion: reduce)",
            ).matches;
            scene.current = createPackagingScene(canvas.current, {
              reducedMotion,
            });
            scene.current.show(stageItems[activeRef.current].kind);
            setStatus("ready");
          })
          .catch(() => !cancelled && setStatus("failed"));
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(element);
    return () => {
      cancelled = true;
      observer.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const choose = (index: number) => {
    setActive(index);
    scene.current?.show(stageItems[index].kind);
  };
  const current = stageItems[active];

  return (
    <div
      ref={stage}
      className="wrap pack-stage"
      data-status={status}
      role="group"
      aria-label={t("포장재 3D 미리보기")}
    >
      <div className="pack-model">
        <canvas
          ref={canvas}
          aria-label={t("{name} 3D 모형. 드래그해서 돌려볼 수 있습니다.", {
            name: t(current.name),
          })}
          role="img"
        />
        {status !== "ready" && (
          <img
            className="pack-fallback"
            src={current.example.thumbnail}
            alt=""
            width={current.example.width}
            height={current.example.height}
          />
        )}
        {status === "ready" && (
          <p className="pack-hint" aria-hidden="true">
            <Move3d size={16} /> {t("드래그해서 돌려보세요")}
          </p>
        )}
      </div>
      <div className="pack-side">
        <div
          className="pack-kinds"
          role="group"
          aria-label={t("포장재 종류 선택")}
        >
          {stageItems.map((item, index) => (
            <button
              key={item.kind}
              type="button"
              aria-pressed={index === active}
              onClick={() => choose(index)}
            >
              {t(item.name)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="pack-ad"
          aria-haspopup="dialog"
          aria-label={t("{title} 광고 보기", { title: t(current.example.title) })}
          onClick={() => onOpen(active)}
        >
          <span className="pack-ad-frame">
            <img
              key={current.example.id}
              src={current.example.thumbnail}
              alt=""
              width={current.example.width}
              height={current.example.height}
              decoding="async"
            />
            <span className="zoom-mark" aria-hidden="true">
              <Maximize2 size={15} />
            </span>
          </span>
          <span className="pack-ad-text">
            <small>{t("이 포장재로 만든 실제 광고")}</small>
            <strong>{t(current.example.title)}</strong>
          </span>
        </button>
      </div>
    </div>
  );
}
