// Public contact details only. Never put API keys or private business-plan data here.
export const company = {
  name: "셀업랩스 주식회사",
  englishName: "selluplabs",
  representative: "한동석",
  location: "서울특별시 마포구 양화로 176 B2001-30호",
  englishLocation:
    "B2001-30, 176 Yanghwa-ro, Mapo-gu, Seoul, Republic of Korea",
  // The one company number, written the domestic way in every language.
  phone: "010-5635-6211",
  phoneHref: "tel:01056356211",
  businessNumber: "849-81-03487",
  email: import.meta.env.VITE_CONTACT_EMAIL?.trim() || "selluplabs@gmail.com",
  studioUrl: "https://aiadcast-next.onrender.com/",
  // Google Play page of the upgraded aiadcast app
  // (com.selluplabs.aiadcast.next). Leave it empty until that app is
  // released: the older listing (kr.co.beehivecorp.aiadcast) is the early
  // model and must not be offered. While empty, every start button opens
  // the aiadcast web studio instead.
  playUrl: (import.meta.env.VITE_PLAY_URL?.trim() || null) as string | null,
  patent: "10-2026-0158120",
} as const;
