import { createContext, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { company } from "./config";
import { useI18n } from "./i18n";

/* Every start button goes through here, so it leads to the place where that
   visitor can really start, and the main ones say where that is:
   - Android: the Google Play page. It installs the app for a newcomer and
     shows "Open" to someone who already has it.
   - iPhone and iPad: the web studio, until there is an iOS app.
   - PC: a small window with both ways, the web on this PC or a QR code for
     the Android app.
   Credits are sold only in the Android app, which is why Android visitors
   are not sent to the web, and why the others are told so up front. */
export type Device = "android" | "ios" | "pc";

export function currentDevice(): Device {
  const agent = navigator.userAgent;
  if (/Android/i.test(agent)) return "android";
  // An iPad introduces itself as a Mac, but no Mac has a touch screen.
  if (
    /iPhone|iPad|iPod/i.test(agent) ||
    (/Macintosh/i.test(agent) && navigator.maxTouchPoints > 1)
  )
    return "ios";
  return "pc";
}

export type StudioPage = "create" | "carousel" | "detail-page";

// The studio opens in English unless it is told the language.
const studioLink = (language: string, page?: StudioPage) =>
  `${company.studioUrl}?lang=${language}${page ? `#${page}` : ""}`;

type Start = {
  device: Device;
  choose: (page?: StudioPage) => void;
  buy: () => void;
};
const StartContext = createContext<Start>({
  device: "pc",
  choose: () => undefined,
  buy: () => undefined,
});
export const useStart = () => useContext(StartContext);

export function StartProvider({ children }: { children: ReactNode }) {
  const { t, language } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const buyRef = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<StudioPage>();
  const start = useMemo<Start>(
    () => ({
      device: currentDevice(),
      choose: (next) => {
        setPage(next);
        dialogRef.current?.showModal();
      },
      buy: () => buyRef.current?.showModal(),
    }),
    [],
  );
  return (
    <StartContext.Provider value={start}>
      {children}
      <StartWindow windowRef={dialogRef} id="start-title" title={t("어디서 만드시겠어요?")}>
        <div className="start-ways">
          <section>
            <h3>{t("이 PC에서 웹으로")}</h3>
            <p>{t("처음이면 바로 가입하고, 앱에서 쓰던 계정이면 남은 크레딧을 그대로 쓰세요.")}</p>
            <a className="studio-button" href={studioLink(language, page)}>
              {t("웹에서 시작하기")}
            </a>
          </section>
          <section>
            <h3>{t("안드로이드 앱으로")}</h3>
            <p>{t("휴대폰 카메라로 찍으면 설치하거나 열 수 있어요.")}</p>
            <PlayCode />
          </section>
        </div>
        <p className="start-note">{t(CREDIT_RULE)}</p>
      </StartWindow>
      <StartWindow windowRef={buyRef} id="buy-title" title={t("크레딧은 앱에서 충전해요.")}>
        <ol className="buy-steps">
          <li>{t("안드로이드 휴대폰 카메라로 아래 코드를 찍으세요.")}</li>
          <li>{t("앱을 설치하거나 열고 로그인하세요.")}</li>
          <li>{t("앱의 크레딧 충전에서 구매하세요.")}</li>
        </ol>
        <PlayCode />
        <p className="start-note">
          {t("충전한 크레딧은 같은 계정으로 PC와 아이폰 웹에서도 쓸 수 있어요.")}
        </p>
      </StartWindow>
    </StartContext.Provider>
  );
}

const CREDIT_RULE = "크레딧은 안드로이드 앱에서만 살 수 있어요.";

function PlayCode() {
  const { t } = useI18n();
  const url = company.playUrl;
  return (
    <a
      className="start-qr"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("Google Play에서 aiadcast 열기")}
    >
      <QRCodeSVG
        value={url}
        size={148}
        level="M"
        marginSize={2}
        title={t("Google Play에서 aiadcast 열기")}
      />
    </a>
  );
}

function StartWindow({
  windowRef,
  id,
  title,
  children,
}: {
  windowRef: RefObject<HTMLDialogElement | null>;
  id: string;
  title: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const close = () => windowRef.current?.close();
  return (
    <dialog
      ref={windowRef}
      className="start-dialog"
      aria-labelledby={id}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <button
        type="button"
        className="dialog-close"
        aria-label={t("시작 창 닫기")}
        onClick={close}
      >
        <X size={20} />
      </button>
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  );
}

export function StartButton({
  className,
  page,
  children,
}: {
  className: string;
  page?: StudioPage;
  children: ReactNode;
}) {
  const { language } = useI18n();
  const { device, choose } = useStart();
  if (device === "android")
    return (
      <a className={className} href={company.playUrl}>
        {children}
      </a>
    );
  if (device === "ios")
    return (
      <a className={className} href={studioLink(language, page)}>
        {children}
      </a>
    );
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      onClick={() => choose(page)}
    >
      {children}
    </button>
  );
}

/* The main button's words: on a phone it names the place it opens. */
export function StartLabel() {
  const { t } = useI18n();
  const { device } = useStart();
  if (device === "android") return t("앱에서 광고 만들기");
  if (device === "ios") return t("웹에서 광고 만들기");
  return t("광고 만들기");
}

/* One line right under the main buttons, only where a visitor could wonder. */
export function StartHint() {
  const { t } = useI18n();
  const { device } = useStart();
  if (device === "pc") return null;
  return (
    <p className="start-hint">
      {device === "android"
        ? t("구글플레이가 열리면 ‘설치’, 이미 있으면 ‘열기’를 누르세요.")
        : t(CREDIT_RULE)}
    </p>
  );
}

/* Under the prices: Android goes to the app, a PC gets the steps, and an
   iPhone, which cannot buy yet, gets the reason instead of a button. */
export function BuyCredits({ className }: { className: string }) {
  const { t } = useI18n();
  const { device, buy } = useStart();
  if (device === "ios")
    return (
      <p className="start-hint">
        {t("아이폰에서는 아직 살 수 없어요. 안드로이드 앱에서 충전해 주세요.")}
      </p>
    );
  if (device === "android")
    return (
      <>
        <a className={className} href={company.playUrl}>
          {t("앱에서 크레딧 충전")}
        </a>
        <p className="start-hint">
          {t("앱에 로그인한 뒤 ‘크레딧 충전’에서 구매하세요.")}
        </p>
      </>
    );
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      onClick={buy}
    >
      {t("크레딧 충전 방법 보기")}
    </button>
  );
}

/* For people who already have an account; Android users open their app. */
export function LoginLink({ className, children }: {
  className: string;
  children?: ReactNode;
}) {
  const { t, language } = useI18n();
  const { device } = useStart();
  if (device === "android") return null;
  return (
    <a className={className} href={studioLink(language)}>
      {t("로그인")}
      {children}
    </a>
  );
}

