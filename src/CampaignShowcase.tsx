import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Maximize2,
  X,
} from "lucide-react";
import { useI18n } from "./i18n";
import { company } from "./config";
import { GeneratedShowcase } from "./GeneratedShowcase";
import { totalExamples } from "./generatedExamples";
import series from "./campaigns.json";
import singles from "./onePageCampaigns.json";

const assetRoot = "/images/campaigns";
const cardPath = (id: string, card: number | "cover") =>
  `${assetRoot}/${id}/${card}.webp`;
const singlePath = (id: string, preview = false) =>
  `${assetRoot}/single/${id}${preview ? "-sm" : ""}.webp`;

type Example = (typeof series)[number] | (typeof singles)[number];
type Selection = { example: Example; card: number };
const runningCampaign = series.find((campaign) => campaign.id === "running");

export function CampaignShowcase({ onPreview }: { onPreview: () => void }) {
  const { t, language } = useI18n();
  const lang = language === "ko" ? 0 : 1;
  const [singleLimit, setSingleLimit] = useState(4);
  const [selection, setSelection] = useState<Selection | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const open = (example: Example) => {
    setSelection({ example, card: 1 });
    dialog.current?.showModal();
  };
  const turn = (step: number) =>
    setSelection((current) => {
      if (!current || !("cards" in current.example)) return current;
      return {
        ...current,
        card: Math.max(1, Math.min(current.example.cards, current.card + step)),
      };
    });
  const cards =
    selection && "cards" in selection.example ? selection.example.cards : 1;
  return (
    <>
      <section id="home" className="campaign-hero" aria-labelledby="hero-title">
        <div className="wrap campaign-intro">
          <p className="product-signature" lang="en">
            aiadcast
          </p>
          <h1 id="hero-title">{t("AI로 광고 이미지를 만드세요.")}</h1>
          <p className="campaign-description">
            {t("사진과 설명을 넣고, 원페이지나 캐러셀을 선택하세요.")}
          </p>
          <a className="studio-button" href={company.studioUrl}>
            {t("광고 만들기")}
          </a>
        </div>
        {runningCampaign && (
          <button
            type="button"
            className="hero-example"
            aria-haspopup="dialog"
            onClick={() => open(runningCampaign)}
          >
            <span className="hero-photo">
              <img
                src={cardPath(runningCampaign.id, 4)}
                alt=""
                width="1080"
                height="1350"
                fetchPriority="high"
              />
            </span>
            <span className="hero-caption">
              {t("러닝화 캐러셀 · 전체 {count}장 보기", {
                count: runningCampaign.cards,
              })}
              <ChevronRight size={15} aria-hidden="true" />
            </span>
          </button>
        )}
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
          <a href="#carousel">
            {t("캐러셀 사례")}{" "}
            <span>{t("{count}세트", { count: series.length })}</span>
          </a>
        </nav>
        <section
          className="campaign-section wrap"
          id="onepage"
          aria-labelledby="onepage-title"
        >
          <div className="campaign-heading">
            <div>
              <h2 id="onepage-title">{t("원페이지 광고 이미지")}</h2>
              <p>{t("상품의 특징, 가격, 구매 안내를 한 장에서 확인하세요.")}</p>
            </div>
            <a className="plain-action" href={company.studioUrl + "#create"}>
              {t("원페이지 만들기")} <ArrowUpRight size={17} />
            </a>
          </div>
          <ul className="single-grid">
            {singles.slice(0, singleLimit).map((example) => (
              <li key={example.id}>
                <button
                  className="campaign-tile"
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => open(example)}
                >
                  <span className="single-mat">
                    <img
                      src={singlePath(example.id, true)}
                      loading="lazy"
                      decoding="async"
                      alt=""
                    />
                    <span className="zoom-mark">
                      <Maximize2 size={15} />
                    </span>
                  </span>
                  <span className="tile-foot">
                    <strong>{example.title[lang]}</strong>
                    <small>
                      {example.kind === "product" ? t("상품") : t("서비스")}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="collection-actions">
            <button
              type="button"
              className="collection-pill"
              aria-expanded={singleLimit === singles.length}
              onClick={() =>
                setSingleLimit(
                  singleLimit === singles.length ? 4 : singles.length,
                )
              }
            >
              {singleLimit === singles.length
                ? t("추천 사례 접기")
                : t("추천 사례 {count}장 모두 보기", { count: singles.length })}
              <ChevronDown size={16} />
            </button>
          </div>
          <details className="archive">
            <summary>
              {t("포장재·상품 아카이브")}{" "}
              <span>{t("{count}장", { count: totalExamples })}</span>
              <ChevronDown size={17} />
            </summary>
            <GeneratedShowcase />
          </details>
        </section>
        <section
          className="series-section"
          id="carousel"
          aria-labelledby="carousel-title"
        >
          <div className="wrap campaign-section">
            <div className="campaign-heading">
              <div>
                <h2 id="carousel-title">{t("캐러셀 광고 이미지")}</h2>
                <p>
                  {t(
                    "캠페인을 골라 첫 장의 후킹부터 마지막 구매·상담 안내까지 넘겨보세요.",
                  )}
                </p>
              </div>
              <a
                className="plain-action"
                href={company.studioUrl + "#carousel"}
              >
                {t("캐러셀 만들기")} <ArrowUpRight size={17} />
              </a>
            </div>
            <ul className="series-grid">
              {series.map((example) => (
                <li key={example.id}>
                  <button
                    type="button"
                    className="campaign-tile"
                    aria-haspopup="dialog"
                    onClick={() => open(example)}
                  >
                    <span className="series-mat">
                      <img
                        src={cardPath(example.id, "cover")}
                        alt=""
                        width="360"
                        height="450"
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="card-total">
                        <Layers size={13} />
                        {t("{count}장", { count: example.cards })}
                      </span>
                    </span>
                    <span className="series-foot">
                      <small>{example.category[lang]}</small>
                      <strong>{example.title[lang]}</strong>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="sample-note">
              {t(
                "aiadcast 제작 예시입니다. 이미지 속 브랜드·가격·혜택은 예시의 일부입니다.",
              )}
            </p>
          </div>
        </section>
      </div>
      <div className="wrap app-preview-link">
        <button className="plain-action" type="button" onClick={onPreview}>
          {t("모바일 앱 살펴보기")} <ArrowRight size={17} />
        </button>
      </div>
      <dialog
        ref={dialog}
        className="campaign-viewer"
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
        {selection && (
          <div className="viewer-inner">
            <header>
              <div>
                <small>
                  {cards > 1
                    ? t("캐러셀 광고 이미지")
                    : t("원페이지 광고 이미지")}
                </small>
                <h2 id="campaign-viewer-title">
                  {selection.example.title[lang]}
                </h2>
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
                src={
                  cards > 1
                    ? cardPath(selection.example.id, selection.card)
                    : singlePath(selection.example.id)
                }
                alt={t("{title} 광고 {card}번째 이미지", {
                  title: selection.example.title[lang],
                  card: selection.card,
                })}
              />
            </div>
            {cards > 1 && (
              <div className="viewer-pagination">
                <button
                  type="button"
                  aria-disabled={selection.card === 1}
                  aria-label={t("이전 카드")}
                  onClick={() => turn(-1)}
                >
                  <ChevronLeft size={20} />
                </button>
                <span aria-live="polite">
                  {selection.card} / {cards}
                </span>
                <button
                  type="button"
                  aria-disabled={selection.card === cards}
                  aria-label={t("다음 카드")}
                  onClick={() => turn(1)}
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
