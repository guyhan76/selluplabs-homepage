import { useI18n } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Mail, Menu, MessageCircle, Plus, X } from "lucide-react";
import { company } from "./config";
import { LoginLink } from "./start";
import { ContactDialog, AppPreview } from "./Dialogs";
import { CampaignShowcase } from "./CampaignShowcase";
import { ShortformSection } from "./ShortformSection";
import { CustomOrderPage, type CustomFormat } from "./CustomOrderPage";
import {
  CompanySection,
  CompareSection,
  FinalCta,
  MadeToOrderSection,
  HowSection,
  PricingSection,
} from "./VisitorSections";

// Ordered by what a visitor wants to know: examples, price, answers.
const navigationCopy = [
  { label: "원페이지", href: "#onepage" },
  { label: "포장재", href: "#packaging" },
  { label: "캐러셀", href: "#carousel" },
  { label: "상세페이지", href: "#detail" },
  { label: "숏폼 대행", href: "#shortform" },
  { label: "주문제작", href: "#custom" },
  { label: "요금", href: "#pricing" },
  { label: "자주 묻는 질문", href: "#faq" },
  { label: "회사 소개", href: "#about" },
];
// Only the doubts the sections above do not already settle.
const faqCopy = [
  {
    question: "직접 만들기와 주문제작은 무엇이 다른가요?",
    answer:
      "직접 만들기는 aiadcast에서 손님이 크레딧을 사서 광고 이미지를 만드는 방식이에요. 주문제작은 셀업랩스가 원페이지 이미지, 캐러셀, 상세페이지, 모션 8초 광고를 대신 만들어 드리는 주문이에요. 원페이지 이미지는 1장 33,000원, 모션 8초 광고는 1편 49,500원부터이고 모두 부가세 포함이에요. 매달 릴스를 맡기는 숏폼 대행은 별도 상품이에요.",
  },
  {
    question: "AI가 만든 티가 나거나 내 상품과 다르게 나오지 않나요?",
    answer:
      "올린 실제 상품 사진을 기준으로 만들어요. 마음에 들지 않는 부분은 정밀편집에서 말하듯 요청해 고칠 수 있어요.",
  },
  {
    question: "만든 광고를 상업적으로 써도 되나요?",
    answer: "네. 광고, 상세페이지, SNS, 제안서 어디에나 쓸 수 있어요.",
  },
  {
    question: "어떤 이미지 비율로 만들 수 있나요?",
    answer: "정사각형 1:1, 세로 피드 4:5, 스토리 9:16 중에서 고를 수 있어요.",
  },
  {
    question: "아이폰에서도 쓸 수 있나요?",
    answer:
      "네. 아이폰과 PC에서는 웹으로 쓸 수 있어요. 다만 크레딧은 지금 안드로이드 앱에서만 살 수 있어요. iOS 앱은 준비 중이에요.",
  },
];
/* Headings and blocks rise into place as they scroll into view. Marked
   with data attributes (not classes React owns), and skipped entirely for
   reduced motion, so content is never hidden without the effect. */
const revealTargets =
  ".format-head, .campaign-picker, .detail-wall, .lean-title, .compare-pair, .plan-list, .faq-layout, .closing-formats, .final-button, .sf-head, .sf-block";
function useRevealOnScroll() {
  useEffect(() => {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = "shown";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );
    document.querySelectorAll<HTMLElement>(revealTargets).forEach((element) => {
      if (element.closest(".how-sticky")) return;
      if (element.getBoundingClientRect().top < window.innerHeight) return;
      element.dataset.reveal = "waiting";
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);
}
/* The made-to-order page is its own view: /custom on the site, or #custom
   (which also works in previews). Any other hash returns to the homepage
   and scrolls to that section once it has rendered. */
const customFormatNames: Record<CustomFormat, string> = {
  onepage: "원페이지 이미지",
  carousel: "캐러셀",
  detail: "상세페이지",
  motion: "모션 8초 광고",
};
const onCustomPath = () => /^\/custom\/?$/.test(window.location.pathname);
const isCustomView = () => onCustomPath() || window.location.hash === "#custom";
function useCustomView() {
  const [custom, setCustom] = useState(isCustomView);
  useEffect(() => {
    const update = () => setCustom(isCustomView());
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
    };
  }, []);
  useEffect(() => {
    if (custom) {
      window.scrollTo({ top: 0 });
      document.title = "주문제작 | 셀업랩스";
      return;
    }
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [custom]);
  return custom;
}
/* On the dark footer the mark is the white cut-out version, so the
   square does not disappear into the background. */
function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className="brand">
      <img
        src={light ? "/logo-mark-light.svg" : "/favicon.svg?v=2"}
        width="32"
        height="32"
        alt=""
      />
      <span>
        sell<span className="brand-up">up</span>labs
        <span className="brand-period">.</span>
      </span>
    </span>
  );
}
export default function App() {
  const { t, language, setLanguage, localize } = useI18n();
  const custom = useCustomView();
  // On /custom a bare #section would stay on this page; send it home.
  const home = (href: string) => (custom && onCustomPath() ? `/${href}` : href);
  const navigation = localize(navigationCopy).map((item) => ({
    ...item,
    href: item.href === "#custom" ? item.href : home(item.href),
  }));
  const faqs = localize(faqCopy);
  const address =
    language === "en" ? company.englishLocation : company.location;
  const [menuOpen, setMenuOpen] = useState(false);
  useRevealOnScroll();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const contactRef = useRef<HTMLDialogElement>(null);
  const previewRef = useRef<HTMLDialogElement>(null);
  // A button can open the form on its own inquiry type (a new object each
  // time, so it applies again); the plain contact buttons keep the draft.
  const [contactPreset, setContactPreset] = useState<{
    type: string | null;
    note?: string;
  } | null>(null);
  const openContact = (type?: string, note?: string) => {
    setMenuOpen(false);
    setContactPreset({ type: type ?? null, note });
    contactRef.current?.showModal();
  };
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <>
      <a className="skip-link" href="#main">
        {t("본문으로 바로가기")}
      </a>
      <header className="site-header">
        <div className="header-inner wrap">
          <a className="brand-link" href={home("#home")} aria-label={t("셀업랩스 홈")}>
            <Brand />
          </a>
          <nav className="desktop-nav" aria-label={t("주 메뉴")}>
            {navigation.map((item) => (
              <a
                href={item.href}
                key={item.href}
                className={item.href === "#custom" ? "nav-custom" : undefined}
                aria-current={custom && item.href === "#custom" ? "page" : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="header-actions">
            <div
              className="language-switch"
              role="group"
              aria-label={t("언어 선택")}
            >
              <button
                type="button"
                lang="ko"
                aria-label="한국어"
                aria-pressed={language === "ko"}
                onClick={() => setLanguage("ko")}
              >
                KO
              </button>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                lang="en"
                aria-label="English"
                aria-pressed={language === "en"}
                onClick={() => setLanguage("en")}
              >
                EN
              </button>
            </div>
            <LoginLink className="header-login" />
            <button
              type="button"
              className="header-contact"
              aria-label={t("문의하기")}
              title={t("문의하기")}
              onClick={() => openContact()}
            >
              <span className="header-contact-label">{t("문의하기")}</span>
              <ArrowUpRight className="header-contact-arrow" size={16} />
              <Mail
                className="header-contact-mobile-icon"
                size={16}
                aria-hidden="true"
              />
            </button>
            <button
              className="menu-toggle"
              type="button"
              aria-label={menuOpen ? t("메뉴 닫기") : t("메뉴 열기")}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <nav
          className="mobile-nav"
          id="mobile-navigation"
          aria-label={t("모바일 메뉴")}
          hidden={!menuOpen}
        >
          {navigation.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
              <ArrowUpRight size={18} />
            </a>
          ))}
          <LoginLink className="mobile-login">
            <ArrowUpRight size={18} />
          </LoginLink>
        </nav>
      </header>
      <main id="main">
        {custom ? (
          <CustomOrderPage
            onContact={(type, format) =>
              openContact(
                type,
                format && `[${t("주문제작")}: ${t(customFormatNames[format])}]\n`,
              )
            }
          />
        ) : (
          <>
        <CampaignShowcase onPreview={() => previewRef.current?.showModal()} />
        <CompareSection />
        <HowSection />
        <PricingSection />
        <MadeToOrderSection />
        <section className="faq-section" id="faq" aria-labelledby="faq-title">
          <div className="wrap faq-layout">
            <div>
              <h2 id="faq-title">{t("자주 묻는 질문")}</h2>
            </div>
            <div className="faq-list">
              {faqs.map((faq, index) => (
                <article className="faq-item" key={faq.question}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={openFaq === index}
                      aria-controls={`faq-answer-${index}`}
                      id={`faq-question-${index}`}
                      onClick={() =>
                        setOpenFaq(openFaq === index ? null : index)
                      }
                    >
                      {faq.question}
                      <Plus size={20} />
                    </button>
                  </h3>
                  <div
                    id={`faq-answer-${index}`}
                    role="region"
                    aria-labelledby={`faq-question-${index}`}
                    hidden={openFaq !== index}
                  >
                    <p>{faq.answer}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        <FinalCta />
        <ShortformSection />
        <CompanySection
          onContact={() => openContact()}
        />
          </>
        )}
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <div className="footer-top">
            <a href={home("#home")} aria-label={t("셀업랩스 홈")}>
              <Brand light />
            </a>
            <a href={custom ? "#custom" : "#home"} className="back-top">
              {t("맨 위로 ")}
              <ArrowUpRight size={15} />
            </a>
          </div>
          <div className="footer-bottom">
            <div>
              <strong>{t(company.name)}</strong>
              <p>
                {t("대표이사 ")}
                {language === "en" ? "Dong-seok Han" : company.representative}
                <span>
                  {t("사업자등록번호 ")}
                  {company.businessNumber}
                </span>
              </p>
              <p>
                {t("통신판매업신고 ")}
                {t(company.mailOrderNumber)}
                <span>
                  <a
                    href={company.businessRecordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("사업자정보 확인")}
                  </a>
                </span>
                <span>
                  {t("호스팅 제공 ")}
                  {company.hosting}
                </span>
              </p>
              <p>
                {address}
                <span>
                  {t("정보통신업 · AI 마케팅 콘텐츠 서비스 개발 및 운영")}
                </span>
              </p>
            </div>
            <div className="footer-contact-details">
              {company.kakaoChatUrl && (
                <a
                  className="contact-line"
                  href={company.kakaoChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="contact-line-icon" aria-hidden="true">
                    <MessageCircle size={16} />
                  </span>
                  {t("카톡 문의")}
                </a>
              )}
              <a className="contact-line" href={company.phoneHref}>
                <span className="contact-line-icon" aria-hidden="true">☎️ </span>
                {language === "en" ? company.phone : company.domesticPhone}
              </a>
              <a className="contact-line" href={`mailto:${company.email}`}>
                <span className="contact-line-icon" aria-hidden="true">
                  <Mail size={16} />
                </span>
                {company.email}
              </a>
            </div>
            <nav className="footer-policy-links" aria-label={t("서비스 정책")}>
              <a href="/privacy/">{t("개인정보처리방침")}</a>
              <a href="/terms/">{t("서비스 이용약관")}</a>
              <a href="/order/#refund">{t("환불 규정")}</a>
            </nav>
            <span className="copyright">
              © {new Date().getFullYear()} selluplabs. All rights reserved.
            </span>
          </div>
        </div>
      </footer>
      <ContactDialog dialogRef={contactRef} preset={contactPreset} />
      <AppPreview dialogRef={previewRef} />
    </>
  );
}
