import { useI18n } from "./i18n";
import { company } from "./config";

/* The two ways to get an ad, always side by side and always in the same
   colours: blue makes it yourself in aiadcast, orange has us make it. */
export function StartDoors({
  studioUrl = company.studioUrl,
  studioLabel,
}: {
  studioUrl?: string;
  studioLabel?: string;
}) {
  const { t } = useI18n();
  return (
    <ul className="start-doors">
      <li>
        <a className="door-button is-self" href={studioUrl}>
          {studioLabel ?? t("직접 만들기")}
        </a>
        <p>
          <strong>{t("광고 이미지")}</strong>
          <br />
          {t("앱에서 내가 3분")}
          <br />
          {t("월 33,900원, 20장")}
        </p>
      </li>
      <li>
        <a className="door-button is-order" href="/order/">
          {t("제작 맡기기")}
        </a>
        <p>
          <strong>{t("8초 광고 영상")}</strong>
          <br />
          {t("셀업랩스가 3영업일")}
          <br />
          {t("1편 49,500원")}
        </p>
      </li>
    </ul>
  );
}
