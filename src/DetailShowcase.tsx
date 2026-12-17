import { useState } from "react";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";

/* Detail pages: the long product pages made for Coupang and Smart Store.
   Ten finished pages stand side by side, each one scrolling slowly through
   its own screen so the whole page reads at a glance, from the hook at the
   top to the buy button at the bottom. A pause button stops the motion,
   and reduced motion shows each page from its top without moving. */
export const detailPages = [
  { id: "renergie", label: ["화장품", "Cosmetics"], width: 148 },
  { id: "corsa", label: ["러닝화", "Running shoes"], width: 176 },
  { id: "seolhyang", label: ["딸기", "Strawberries"], width: 250 },
  { id: "monitor", label: ["모니터", "Monitor"], width: 143 },
  { id: "valdessi", label: ["가방", "Bag"], width: 182 },
  { id: "patek", label: ["시계", "Watch"], width: 143 },
  { id: "earphone", label: ["이어폰", "Earphones"], width: 178 },
  { id: "maxmara", label: ["코트", "Coat"], width: 178 },
  { id: "gucci", label: ["선글라스", "Sunglasses"], width: 250 },
  { id: "stuart", label: ["구두", "Shoes"], width: 229 },
] as const;
const PAGE_HEIGHT = 2000;

export function DetailShowcase() {
  const { t, language } = useI18n();
  const [paused, setPaused] = useState(false);
  const label = (pair: readonly [string, string]) => (language === "en" ? pair[1] : pair[0]);
  return (
    <section className="format-section detail-section" id="detail" aria-labelledby="detail-title">
      <header className="wrap format-head">
        <p className="format-eyebrow">{t("상세페이지")}</p>
        <h2 id="detail-title">{t("끝까지 읽히게 만듭니다.")}</h2>
        <p>
          {t(
            "사진과 핵심 특징만 넣으면, 첫 화면의 후킹부터 구매 안내까지 한 페이지로 이어집니다. 실제 사례 {count}개를 확인하세요.",
            { count: detailPages.length },
          )}
        </p>
        <a className="plain-action" href={company.studioUrl + "#detail-page"}>
          {t("상세페이지 만들기")} <ArrowUpRight size={17} />
        </a>
      </header>
      <div className={"wrap detail-wall" + (paused ? " is-paused" : "")}>
        <ul className="detail-pages" tabIndex={0} aria-label={t("상세페이지 사례 {count}개", { count: detailPages.length })}>
          {detailPages.map((page, index) => (
            <li key={page.id}>
              <figure>
                <div className="detail-screen">
                  <img
                    src={`/images/detail/${page.id}.webp`}
                    alt={t("{label} 상세페이지 전체", { label: label(page.label) })}
                    width={page.width}
                    height={PAGE_HEIGHT}
                    loading="lazy"
                    decoding="async"
                    /* Neighbours move at different speeds so the wall never
                       reads as one block. */
                    style={{ animationDuration: `${34 + (index % 3) * 8}s`, animationDelay: `${-index * 3}s` }}
                  />
                </div>
                <figcaption>{label(page.label)}</figcaption>
              </figure>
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
    </section>
  );
}
