import contact from "../contact.json";

// Public contact details only. Never put API keys or private business-plan data here.
export const company = {
  name: "셀업랩스 주식회사",
  englishName: "selluplabs",
  representative: "한동석",
  // As written on the mail-order business certificate; card companies compare it.
  location:
    "서울특별시 마포구 양화로 176, 동교동 스타피카소 지하2층 비2001-30호 (동교동)",
  englishLocation:
    "B2001-30, 176 Yanghwa-ro, Mapo-gu, Seoul, Republic of Korea",
  phone: "+82 10-5635-6211",
  domesticPhone: "010-5635-6211",
  // Korean visitors' phones show and dial the number as written here.
  phoneHref: "tel:010-5635-6211",
  englishPhoneHref: "tel:+821056356211",
  businessNumber: "849-81-03487",
  mailOrderNumber: "2026-서울마포-2946",
  // The Fair Trade Commission's public record of this business.
  businessRecordUrl:
    "https://www.ftc.go.kr/bizCommPop.do?wrkr_no=8498103487",
  hosting: "Cloudflare, Inc.",
  // KakaoTalk channel chat from contact.json; its buttons stay hidden while empty.
  kakaoChatUrl: import.meta.env.VITE_KAKAO_CHAT_URL?.trim() || contact.kakaoChatUrl,
  email: import.meta.env.VITE_CONTACT_EMAIL?.trim() || "help@selluplabs.com",
  studioUrl: "https://aiadcast-next.onrender.com/",
  // Google Play page of the upgraded aiadcast app
  // (com.selluplabs.aiadcast.next). The older listing with the same name
  // (kr.co.beehivecorp.aiadcast) is the early model and must not be offered.
  playUrl:
    import.meta.env.VITE_PLAY_URL?.trim() ||
    "https://play.google.com/store/apps/details?id=com.selluplabs.aiadcast.next",
  patent: "10-2026-0158120",
} as const;
