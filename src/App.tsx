import { useI18n } from "./i18n";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Mail,
  Menu,
  Plus,
  X,
} from "lucide-react";
import { company } from "./config";
import { ContactDialog, AppPreview } from "./Dialogs";
import { CampaignShowcase } from "./CampaignShowcase";
import { Applications, AppInstall } from "./Applications";

const navigationCopy = [
  { label: "원페이지", href: "#onepage" },
  { label: "캐러셀", href: "#carousel" },
  { label: "활용 방법", href: "#applications" },
  { label: "기술", href: "#technology" },
  { label: "회사 소개", href: "#about" },
];
const faqCopy = [
  {
    question: "원페이지와 캐러셀은 어떻게 다른가요?",
    answer: "원페이지는 상품과 혜택을 한 장에 담습니다. 캐러셀은 여러 장을 넘기면서 관심을 끌고, 특징을 설명하고, 구매나 상담으로 안내할 때 적합합니다.",
  },
  {
    question: "어떤 정보를 준비하면 되나요?",
    answer: "상품이나 서비스의 제목, 상세 설명, 강조할 내용과 참고 사진을 준비하세요. 광고에 넣을 가격이나 연락처가 있으면 함께 입력하세요.",
  },
  {
    question: "어떤 이미지 비율로 만들 수 있나요?",
    answer: "정사각형 1:1, 세로 피드 4:5, 스토리 9:16 중 게시할 채널에 맞는 비율을 고를 수 있습니다.",
  },
  {
    question: "서비스는 어디에서 이용할 수 있나요?",
    answer: "이 페이지의 ‘광고 만들기’를 누르면 aiadcast 웹이 열립니다. 기업 도입과 제작 협업은 문의하기를 이용해주세요.",
  },
];
function Brand() {
  return (
    <span className="brand">
      <img src="/favicon.svg?v=2" width="32" height="32" alt="" />
      <span>
        sell<span className="brand-up">up</span>labs
        <span className="brand-period">.</span>
      </span>
    </span>
  );
}
export default function App() {
  const { t, language, setLanguage, localize } = useI18n();
  const navigation = localize(navigationCopy);
  const faqs = localize(faqCopy);
  const address =
    language === "en" ? company.englishLocation : company.location;
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const contactRef = useRef<HTMLDialogElement>(null);
  const previewRef = useRef<HTMLDialogElement>(null);
  const openContact = () => {
    setMenuOpen(false);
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
          <a className="brand-link" href="#home" aria-label={t("셀업랩스 홈")}>
            <Brand />
          </a>
          <nav className="desktop-nav" aria-label={t("주 메뉴")}>
            {navigation.map((item) => (
              <a href={item.href} key={item.href}>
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
            <button
              type="button"
              className="header-contact"
              aria-label={t("문의하기")}
              title={t("문의하기")}
              onClick={openContact}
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
        </nav>
      </header>
      <main id="main">
        <CampaignShowcase onPreview={() => previewRef.current?.showModal()} />
        <Applications />
        <section
          className="technology-section section-space"
          id="technology"
          aria-labelledby="technology-title"
        >
          <div className="wrap">
            <div className="section-heading">
              <h2 id="technology-title">
                {t("상품의 규격과 이미지.")}
                <br />
                <span>{t("두 정보를 연결하는 기술.")}</span>
              </h2>
              <p>
                {t("상품을 표현하는 데 필요한 구체적인 정보를")}
                <br />
                {t("마케팅 콘텐츠 생성의 기준으로 활용합니다.")}
              </p>
            </div>
            <div
              className="technology-flow"
              aria-label={t("상품 규격과 이미지 결합 기반 콘텐츠 생성 기술")}
            >
              <div className="tech-inputs">
                <div className="tech-input">
                  <span>01 / SPECIFICATION</span>
                  <strong>{t("상품 규격 정보")}</strong>
                  <p>{t("카테고리 · 크기 · 소재 · 특징")}</p>
                </div>
                <div className="tech-input">
                  <span>02 / REFERENCE</span>
                  <strong>{t("상품 이미지")}</strong>
                  <p>{t("형태 · 디테일 · 시각적 특징")}</p>
                </div>
              </div>
              <div className="tech-connector" aria-hidden="true">
                <span />
                <ArrowRight size={20} />
              </div>
              <div className="tech-engine">
                <span className="engine-label">SELLUPLABS TECHNOLOGY</span>
                <span className="engine-word">
                  ai<span>adcast</span>
                </span>
                <div>{t("규격 정보 + 상품 이미지 결합")}</div>
              </div>
              <div className="tech-connector" aria-hidden="true">
                <span />
                <ArrowRight size={20} />
              </div>
              <div className="tech-result">
                <span>OUTPUT / CONTENT</span>
                <strong>{t("마케팅 콘텐츠")}</strong>
                <p>
                  {t("상품 이미지 + 설명 문구")}
                  <br />
                  {t("+ 기업 정보")}
                </p>
                <div>
                  <span>1:1</span>
                  <span>4:5</span>
                  <span>9:16</span>
                </div>
              </div>
            </div>
            <div className="technology-evidence">
              <article>
                <span className="evidence-label">INTELLECTUAL PROPERTY</span>
                <h3>{t("특허 1건 출원")}</h3>
                <p>
                  {t("상품 규격 정보와 상품 이미지를 결합한")}
                  <br />
                  {t("마케팅 콘텐츠 자동 생성 시스템 및 그 방법")}
                </p>
                <div className="evidence-detail">
                  {t("출원번호 ")}
                  {company.patent}
                  <span>2026.08.21</span>
                </div>
              </article>
              <article>
                <span className="evidence-label">RESEARCH & DEVELOPMENT</span>
                <h3>{t("연구개발전담부서 운영")}</h3>
                <p>
                  {t("인정받은 연구개발전담부서를 중심으로")}
                  <br />
                  {t("상품 정보 반영과 콘텐츠 품질을 연구합니다.")}
                </p>
                <div className="evidence-detail">
                  {t("상품 이해 · 생성 품질 고도화")}
                </div>
              </article>
              <article>
                <span className="evidence-label">TECHNOLOGY TO PRODUCT</span>
                <h3>{t("aiadcast 광고 이미지 제작")}</h3>
                <p>
                  {t("출원 기술을 모바일 서비스로 구현했습니다.")}
                  <br />
                  {t("원페이지 또는 캐러셀로 제작해 보세요.")}
                </p>
                <a
                  className="evidence-detail"
                  href={company.studioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("aiadcast에서 시작하기 ")}
                  <ArrowUpRight size={16} />
                </a>
              </article>
            </div>
          </div>
        </section>
        <section
          className="about-section section-space"
          id="about"
          aria-labelledby="about-title"
        >
          <div className="wrap">
            <div className="about-grid">
              <div>
                <h2 id="about-title">
                  {t("현장의 이해에서 시작한")}
                  <br />
                  {t("AI 기술 기업, 셀업랩스.")}
                </h2>
                <p>
                  {t(
                    "셀업랩스 주식회사는 AI 마케팅 콘텐츠 생성 서비스를 개발·운영하는 정보통신 기업입니다. 포장 산업에서 쌓은 경험을 바탕으로, 상품의 가치를 쉽게 알릴 수 있는 기술을 만듭니다.",
                  )}
                </p>
                <p>
                  {t(
                    "제품의 규격과 소재를 이해하는 것부터 기업의 마케팅을 돕는 것까지. 현장의 필요를 실제로 사용할 수 있는 서비스로 연결합니다.",
                  )}
                </p>
              </div>
              <div className="company-facts">
                <div className="experience">
                  <strong>
                    26<span>+</span>
                  </strong>
                  <span>
                    YEARS OF INDUSTRY EXPERIENCE
                    <small>{t("대표자의 26년 이상 포장 산업 경험")}</small>
                  </span>
                </div>
                <dl>
                  <div>
                    <dt>{t("기업명")}</dt>
                    <dd>
                      {t("셀업랩스 주식회사 ")}
                      <span>selluplabs</span>
                    </dd>
                  </div>
                  <div>
                    <dt>{t("사업 분야")}</dt>
                    <dd>{t("AI 마케팅 콘텐츠 서비스 개발·운영")}</dd>
                  </div>
                  <div>
                    <dt>{t("대표 서비스")}</dt>
                    <dd>aiadcast</dd>
                  </div>
                  <div>
                    <dt>{t("소재지")}</dt>
                    <dd>{address}</dd>
                  </div>
                  <div>
                    <dt>{t("연락처")}</dt>
                    <dd>
                      <a href={company.phoneHref}>{company.phone}</a>
                      <small className="domestic-phone">
                        {t("국내")} {company.domesticPhone}
                      </small>
                    </dd>
                  </div>
                  <div>
                    <dt>{t("이메일")}</dt>
                    <dd>
                      <a href={`mailto:${company.email}`}>{company.email}</a>
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>
        <section className="faq-section" aria-labelledby="faq-title">
          <div className="wrap faq-layout">
            <div>
              <span className="eyebrow">FAQ</span>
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
        <AppInstall />
        <section
          className="contact-section"
          id="contact"
          aria-labelledby="contact-title"
        >
          <div className="wrap contact-grid">
            <div>
              <h2 id="contact-title">
                {t("비즈니스에 필요한 AI,")}
                <br />
                {t("함께 이야기해 보세요.")}
              </h2>
              <p>{t("서비스 도입 · 비즈니스 제휴 · 기술 협력")}</p>
            </div>
            <div className="contact-actions">
              <button
                className="button button-white"
                type="button"
                onClick={openContact}
              >
                {t("서비스·협업 문의 ")}
                <ArrowUpRight size={19} />
              </button>
              <a href={`mailto:${company.email}`}>
                {company.email}
                <ArrowUpRight size={15} />
              </a>
              <a href={company.phoneHref}>
                {company.phone}
                <ArrowUpRight size={15} />
              </a>
              <address>{address}</address>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <div className="footer-top">
            <a href="#home" aria-label={t("셀업랩스 홈")}>
              <Brand />
            </a>
            <a href="#home" className="back-top">
              {t("맨 위로 ")}
              <ArrowUpRight size={15} />
            </a>
          </div>
          <div className="footer-bottom">
            <div>
              <strong>{t(company.name)}</strong>
              <p>
                {t("대표 ")}
                {language === "en" ? "Dong-seok Han" : company.representative}
                <span>
                  {t("사업자등록번호 ")}
                  {company.businessNumber}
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
              <a href={company.phoneHref}>{company.phone}</a>
              <a href={`mailto:${company.email}`}>{company.email}</a>
            </div>
            <nav className="footer-policy-links" aria-label={t("서비스 정책")}>
              <a href="/privacy/">{t("개인정보처리방침")}</a>
              <a href="/terms/">{t("서비스 이용약관")}</a>
            </nav>
            <span className="copyright">
              © {new Date().getFullYear()} selluplabs. All rights reserved.
            </span>
          </div>
        </div>
      </footer>
      <ContactDialog dialogRef={contactRef} />
      <AppPreview dialogRef={previewRef} />
    </>
  );
}
