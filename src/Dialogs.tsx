import { useI18n } from "./i18n";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  Mail,
  MessageCircle,
  X,
} from "lucide-react";
import { company } from "./config";

type InquiryField = "name" | "phone" | "email" | "message";
const inquiryFields: InquiryField[] = ["name", "phone", "email", "message"];
const fieldErrors: Record<InquiryField | "contact", string> = {
  name: "이름이나 회사명을 적어주세요.",
  contact: "연락처나 이메일 중 하나는 꼭 적어주세요.",
  phone: "연락처를 숫자 8자리 이상으로 적어주세요.",
  email: "이메일 주소를 다시 확인해주세요.",
  message: "문의 내용을 적어주세요.",
};
// The same rules as validateInquiry in worker/inquiries.js. The form checks
// them itself so that every refusal is written in the window.
function checkInquiry(form: Record<InquiryField, string>) {
  const errors: Partial<Record<InquiryField, string>> = {};
  const phone = form.phone.trim();
  const email = form.email.trim();
  if (!form.name.trim()) errors.name = fieldErrors.name;
  if (!phone && !email) errors.phone = fieldErrors.contact;
  if (phone && !(/^[0-9+()\-.\s]{8,30}$/.test(phone) && phone.replace(/\D/g, "").length >= 8))
    errors.phone = fieldErrors.phone;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = fieldErrors.email;
  if (!form.message.trim()) errors.message = fieldErrors.message;
  return errors;
}

export function ContactDialog({
  dialogRef,
  preset = null,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  preset?: { type: string | null; note?: string } | null;
}) {
  const { t, language } = useI18n();
  // idle → sending → sent; "failed" keeps the draft and offers email.
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">(
    "idle",
  );
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<Partial<Record<InquiryField, string>>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const [copied, setCopied] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    type: "service",
    message: "",
    website: "",
  });
  /* One door: every button opens the same "상담 문의하기" form, and the
     visitor picks the kind of work (short-form included) in it. */
  useEffect(() => {
    if (!preset?.type) return;
    // From the made-to-order page the format is noted at the top of an
    // empty message, so the inquiry says which work it is about.
    setForm((current) => ({
      ...current,
      type: preset.type ?? current.type,
      message:
        preset.note && !current.message.trim() ? preset.note : current.message,
    }));
  }, [preset]);
  const inquiryTypes = {
    service: {
      label: "광고 이미지 제작 문의",
      title: "상담 문의하기",
      intro: [
        "원페이지·캐러셀·포장재 광고 이미지,",
        "만들 상품과 쓰실 곳을 알려주세요.",
      ],
      prompt: "상품, 필요한 형식(원페이지·캐러셀), 쓰실 곳을 적어주세요.",
    },
    detail: {
      label: "상세페이지 제작 문의",
      title: "상담 문의하기",
      intro: [
        "쿠팡·스마트스토어에 올릴 상세페이지,",
        "상품과 일정을 알려주세요.",
      ],
      prompt: "상품, 판매 채널, 원하는 일정을 적어주세요.",
    },
    shortform: {
      label: "숏폼 대행 문의",
      title: "상담 문의하기",
      intro: [
        "업종과 운영 중인 계정을 알려주시면,",
        "확인 후 화상 상담 일정을 잡아 드립니다.",
      ],
      prompt:
        "업종, 인스타그램 계정, 원하는 목표(예: 상담 문의 늘리기)를 적어주세요.",
    },
    other: {
      label: "제휴·기타 문의",
      title: "상담 문의하기",
      intro: ["제휴와 협업, 그 밖의 궁금한 점을", "남겨주세요."],
      prompt: "문의 내용을 자유롭게 남겨주세요.",
    },
  };
  const kind =
    inquiryTypes[form.type as keyof typeof inquiryTypes] ??
    inquiryTypes.service;
  const inquiryType = t(kind.label);
  const body = `${t("문의 유형")}: ${inquiryType}\n${t("이름 / 회사명")}: ${form.name}\n${t("연락처")}: ${form.phone}\n${t("회신 이메일")}: ${form.email}\n\n${form.message}`;
  const mailto = `mailto:${company.email}?subject=${encodeURIComponent(`[${t("셀업랩스")}] ${inquiryType} — ${form.name}`)}&body=${encodeURIComponent(body)}`;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = checkInquiry(form);
    setErrors(found);
    const first = inquiryFields.find((name) => found[name]);
    if (first) {
      setStatus("");
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setState("sending");
    setStatus("");
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, language }),
      });
      if (response.ok) {
        setState("sent");
        return;
      }
      setState(response.status === 400 ? "idle" : "failed");
      setStatus(
        response.status === 400
          ? "입력 내용을 다시 확인해주세요. 연락처는 숫자로, 이메일은 주소 형식으로 적어주세요."
          : response.status === 429
            ? "짧은 시간에 문의가 많이 접수되었습니다. 잠시 후 다시 보내거나 이메일로 보내주세요."
            : "지금은 문의를 저장하지 못했습니다. 아래 이메일로 보내주시면 바로 확인하겠습니다.",
      );
    } catch {
      setState("failed");
      setStatus(
        "지금은 문의를 저장하지 못했습니다. 아래 이메일로 보내주시면 바로 확인하겠습니다.",
      );
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        `${t("받는 사람")}: ${company.email}\n${t("제목")}: [${t("셀업랩스")}] ${inquiryType}\n\n${body}`,
      );
      setCopied(true);
      setStatus(
        "문의 내용을 복사했습니다. 사용하시는 이메일에 붙여넣어 보내주세요.",
      );
    } catch {
      setStatus(
        "자동 복사가 지원되지 않습니다. 아래 이메일 주소로 직접 문의해주세요.",
      );
    }
  };
  const change = (name: InquiryField, value: string) => {
    setForm({ ...form, [name]: value });
    const left = { ...errors, [name]: undefined };
    // An email also settles "a phone number or an email".
    if (name === "email" && left.phone === fieldErrors.contact) left.phone = undefined;
    setErrors(left);
  };
  const invalid = (name: InquiryField) =>
    errors[name]
      ? { "aria-invalid": true, "aria-describedby": `contact-${name}-error` }
      : {};
  const fieldError = (name: InquiryField) =>
    errors[name] && (
      <p className="field-error" id={`contact-${name}-error`}>
        {t(errors[name])}
      </p>
    );
  // A click outside does not close this window: a visitor who misses a field,
  // or drags a selection past the edge, must not lose sight of the draft.
  return (
    <dialog
      ref={dialogRef}
      className="contact-dialog"
      aria-labelledby="contact-dialog-title"
      onClose={() => {
        setStatus("");
        setErrors({});
        setCopied(false);
        if (state === "sent") {
          setState("idle");
          setForm({
            name: "",
            phone: "",
            email: "",
            type: "service",
            message: "",
            website: "",
          });
        } else if (state !== "idle") {
          setState("idle");
        }
      }}
    >
      <button
        type="button"
        className="dialog-close"
        aria-label={t("문의 창 닫기")}
        onClick={() => dialogRef.current?.close()}
      >
        <X size={23} />
      </button>
      <span className="eyebrow">CONTACT SELLUPLABS</span>
      <h2 id="contact-dialog-title">{t(kind.title)}</h2>
      <p className="dialog-intro">
        {t(kind.intro[0])}
        <br />
        {t(kind.intro[1])}
      </p>
      {state === "sent" ? (
        <div className="inquiry-sent" role="status">
          <Check size={28} aria-hidden="true" />
          <p className="inquiry-sent-title">{t("문의가 접수되었습니다.")}</p>
          <p>{t("남겨주신 연락처로 확인 후 연락드리겠습니다.")}</p>
          <button
            type="button"
            className="button button-dark"
            onClick={() => dialogRef.current?.close()}
          >
            {t("닫기")}
          </button>
        </div>
      ) : (
        <form ref={formRef} onSubmit={submit} noValidate>
          <div className="form-row">
            <div className="field">
              <label>
                {t("이름 / 회사명")}
                <input
                  required
                  name="name"
                  {...invalid("name")}
                  autoComplete="organization"
                  maxLength={100}
                  value={form.name}
                  placeholder={t("이름 또는 회사명")}
                  onChange={(e) => change("name", e.target.value)}
                />
              </label>
              {fieldError("name")}
            </div>
            <div className="field">
              <label>
                {t("연락처")}
                <input
                  name="phone"
                  {...invalid("phone")}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={30}
                  value={form.phone}
                  placeholder="010-0000-0000"
                  onChange={(e) => change("phone", e.target.value)}
                />
              </label>
              {fieldError("phone")}
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label>
                {t("회신 이메일")}
                <input
                  name="email"
                  {...invalid("email")}
                  type="email"
                  autoComplete="email"
                  maxLength={200}
                  value={form.email}
                  placeholder="name@company.com"
                  onChange={(e) => change("email", e.target.value)}
                />
              </label>
              {fieldError("email")}
            </div>
            <label>
              {t("문의 유형")}
              <span className="select-wrap">
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  {Object.entries(inquiryTypes).map(([value, item]) => (
                    <option key={value} value={value}>
                      {t(item.label)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={17} />
              </span>
            </label>
          </div>
          <div className="field">
            <label>
              {t("문의 내용")}
              <textarea
                required
                name="message"
                {...invalid("message")}
                rows={4}
                maxLength={2000}
                value={form.message}
                placeholder={t(kind.prompt)}
                onChange={(e) => change("message", e.target.value)}
              />
            </label>
            {fieldError("message")}
          </div>
          {/* Hidden from people; bots that fill it are ignored. */}
          <input
            className="inquiry-trap"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
          />
          <p className="form-note">
            {t(
              "연락처나 이메일 중 하나는 꼭 적어주세요. 문의 응대를 위해 입력한 내용을 접수 후 1년간 보관합니다.",
            )}{" "}
            <a href="/privacy/#data">{t("개인정보처리방침")}</a>
          </p>
          <div className="form-actions">
            <button
              className="button button-dark"
              type="submit"
              disabled={state === "sending"}
            >
              {state === "sending" ? t("보내는 중…") : t("문의 보내기")}
            </button>
            {state === "failed" && (
              <>
                <a className="button button-outline" href={mailto}>
                  {t("이메일로 보내기 ")}
                  <ArrowUpRight size={18} />
                </a>
                <button className="copy-button" type="button" onClick={copy}>
                  {copied ? <CheckCheck size={18} /> : <Copy size={18} />}
                  {t(" 내용 복사")}
                </button>
              </>
            )}
          </div>
          <p className="form-status" role="status">
            {t(status)}
          </p>
        </form>
      )}
      {company.kakaoChatUrl && (
        <a
          className="dialog-kakao"
          href={company.kakaoChatUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={18} aria-hidden="true" />
          {t("카톡 문의")}
        </a>
      )}
      <div className="dialog-contact-details">
        <a className="contact-line" href={language === "en" ? company.englishPhoneHref : company.phoneHref}>
          <span className="contact-line-icon" aria-hidden="true">☎️ </span>
          {language === "en" ? company.phone : company.domesticPhone}
        </a>
        <a className="contact-line" href={`mailto:${company.email}`}>
          <span className="contact-line-icon" aria-hidden="true">
            <Mail size={16} />
          </span>
          {company.email}
        </a>
        <address>
          {language === "en" ? company.englishLocation : company.location}
        </address>
      </div>
    </dialog>
  );
}

export function AppPreview({
  dialogRef,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
}) {
  const { t } = useI18n();
  return (
    <dialog
      ref={dialogRef}
      className="app-dialog"
      aria-labelledby="app-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dialogRef.current?.close();
      }}
    >
      <button
        type="button"
        className="dialog-close"
        aria-label={t("앱 소개 닫기")}
        onClick={() => dialogRef.current?.close()}
      >
        <X size={23} />
      </button>
      <div className="app-dialog-copy">
        <span className="eyebrow">MEET AIADCAST</span>
        <h2 id="app-dialog-title">{t("aiadcast 모바일 앱")}</h2>
        <p>
          {t(
            "상품이나 서비스 사진에 소개할 내용과 브랜드 정보를 더해 원페이지 광고, 캐러셀, 상세페이지를 만드세요.",
          )}
        </p>
        <ul>
          <li>
            <Check size={17} />
            {t(" 상품 정보와 참조 이미지 입력")}
          </li>
          <li>
            <Check size={17} />
            {t(" 원페이지 광고 · 캐러셀 · 상세페이지")}
          </li>
          <li>
            <Check size={17} />
            {t(" 브랜드 정보가 담긴 홍보 콘텐츠")}
          </li>
          <li>
            <Check size={17} />
            {t(" 제작 의도 · 추천 매체 · 검색 키워드")}
          </li>
        </ul>
        {company.playUrl ? (
          <a
            className="button button-dark"
            href={company.playUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("Google Play에서 보기 ")}
            <ArrowUpRight size={18} />
          </a>
        ) : (
          <a
            className="button button-dark"
            href={company.studioUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("aiadcast 웹에서 시작하기 ")}
            <ArrowUpRight size={18} />
          </a>
        )}
        <span className="app-screenshot-caption">
          {t("실제 aiadcast 모바일 앱 화면")}
        </span>
      </div>
      <div className="app-phone">
        <img
          src="/images/aiadcast-app-home.jpg"
          alt={t(
            "aiadcast 앱 홈 화면. 원페이지 광고 만들기, 캐러셀 광고 이미지 만들기, 상세페이지 만들기 버튼이 표시되어 있습니다.",
          )}
          width="992"
          height="1617"
        />
      </div>
    </dialog>
  );
}
