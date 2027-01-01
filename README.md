# selluplabs · 셀업랩스 주식회사

셀업랩스와 상품·서비스 사진으로 원페이지 및 캐러셀 광고 이미지를 만드는 **aiadcast**를 소개하는 반응형 홈페이지입니다. React, TypeScript, Vite를 사용하며 정적 웹 호스팅에 배포할 수 있습니다.

공개 주소: https://www.selluplabs.com/

한국어 링크: https://www.selluplabs.com/?lang=ko

영어 링크: https://www.selluplabs.com/?lang=en

상단의 KO / EN 버튼으로 본문, 사례 정보, 활용 예시와 문의창의 언어를 전환합니다. URL의 `lang` 값이 우선하며, 지정하지 않으면 브라우저에 저장한 언어 설정을 사용합니다. 문의창에 입력한 내용과 선택한 사례·활용 채널은 언어를 바꿔도 유지합니다. 실제 앱 생성 이미지와 앱 화면은 제공된 원본 언어로 표시합니다.

대표 광고, 형식별 제작 사례, 채널별 활용 방법, 기술과 회사 소개 순서로 구성했습니다. 모바일에서는 메뉴, 사례 갤러리, 기술 설명과 문의 화면이 화면 폭에 맞게 재배치됩니다.

## 실행

Node.js 24를 권장합니다. 최소 지원 버전은 22.12입니다.

```bash
npm ci
npm run dev
```

개발 서버 포트는 5173입니다. 클라우드 작업에서는 기존 `/workspace/selluplabs-homepage` 체크아웃을 사용합니다. 각 작업은 이미 격리되어 있으므로 별도 Git worktree가 필요하지 않습니다.

클라우드에서 기본 npm 캐시 경로에 쓸 수 없으면 다음 명령을 사용합니다.

```bash
npm ci --cache /workspace/.npm-cache
```

이 환경의 재사용 설정 스크립트는 `scripts/cloud-setup.sh`입니다. 잠금 파일에 맞춰 의존성을 설치하고 타입 검사와 프로덕션 빌드를 수행합니다.

```bash
bash scripts/cloud-setup.sh
```

이 프로젝트는 빈 저장소에서 시작한 회사 홈페이지입니다. 소스와 실제 생성 사례를 함께 버전 관리합니다.

## 검증

```bash
npm run typecheck
npm run build -- --logLevel warn
```

브라우저 테스트는 빌드한 결과물을 사용하며, 미리보기 서버를 자동으로 시작·종료합니다. 처음 실행하는 일반 개발 환경에서는 `npx playwright install chromium`으로 테스트 브라우저를 설치하세요.

```bash
npm test
```

이 클라우드 환경에는 Chromium이 설치되어 있습니다.

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test
```

PC와 모바일에서 광고 형식별 제작 링크, 원페이지 확대, 캐러셀 12세트의 58장 순서·탐색과 닫은 뒤 초점 복귀를 검증합니다. 검증 항목은 첫 화면의 사업 설명, PC·모바일 화면, 5개 포장재 카테고리와 이미지 비율 필터, 60개 사례 검색·단계별 더 보기·전체 펼치기, 6개 활용 채널과 상품 선택, Google Play 설치 링크와 실제 QR 디코딩, 모바일 내비게이션, FAQ, 앱 소개, 문의 양식과 클립보드, 키보드 초점 및 자동 접근성 검사입니다. 추가로 전체 주소·전화·이메일, 한국어·영어 공유 링크와 언어 설정·브라우저 이력, 영어 검색·활용 예시·FAQ, 영어 문의 내용 복사와 접근성을 검증합니다. 화면 폭 320~1920px에서 가로 넘침을 확인합니다. 테스트는 이메일을 발송하거나 결제를 수행하지 않습니다.

## 콘텐츠 수정

- `src/CampaignShowcase.tsx`, `src/campaigns.css`: 대표 캠페인, 원페이지·캐러셀 컬렉션과 카드 뷰어
- `src/campaigns.json`, `src/onePageCampaigns.json`: 한국어·영어 사례명과 카드 수
- `src/MotionRow.tsx`, `src/MotionShowcase.tsx`, `src/motionSamples.json`, `public/images/motion/`: 헤드카피와 가격까지 들어간 원페이지 모션 광고 5편. 사례마다 `<id>.mp4`(720x1280, 소리 없음), `<id>.webp`(첫 장면), `<id>-still.webp`(글자가 모두 보이는 정지 화면)를 함께 넣습니다. 영상을 바꿀 때는 이전 영상이 캐시로 남지 않게 새 `id`를 씁니다. 상세페이지 모션 줄은 `src/DetailShowcase.tsx`의 `motionPicks`에서 고릅니다. 상세페이지 모션은 헤드카피·가격·버튼이 없는 상품 영상만 씁니다(글자가 들어간 광고 영상은 원페이지 모션). 통이미지 상세페이지의 영상은 `public/images/detail/<id>/motion.mp4`(소리 없음, 첫 장면 `motion.webp`)에 두고, 이 줄에서 열 때만 상세페이지 위에 보여 줍니다.
- `src/App.tsx`: 회사 소개, 서비스, 기술, FAQ 및 문의 영역
- `src/Applications.tsx`: 기업 홍보·명함·블로그·릴스·상품 상세·매장 활용 예시, 이용 가치와 앱 설치 안내
- `src/marketing.css`: 전체 갤러리와 활용·설치 영역의 반응형 스타일
- `src/Dialogs.tsx`: 앱 미리보기 및 이메일 문의 창
- `src/GeneratedShowcase.tsx`, `src/generatedExamples.ts`: 실제 생성 사례 갤러리와 카테고리별 데이터
- `src/styles.css`: 브랜드 색상, 레이아웃, 반응형 및 모션 설정
- `src/config.ts`: 공개 기업 정보, 한국어·영어 주소, 전화번호, 이메일, Google Play 주소
- `src/i18n.tsx`, `src/en.json`: 언어 상태·공유 URL·메타데이터와 영어 번역
- `src/international.css`: 언어 버튼·연락처와 영어 화면 반응형 스타일
- `public/images/`: 실제 aiadcast 로고, 앱 홈 화면, 실제 생성 이미지 60장과 WebP 미리보기 및 링크 공유용 이미지

문의 이메일은 `help@selluplabs.com`입니다. 시작 버튼은 `src/start.tsx`가 기기에 맞춰 연결합니다. 안드로이드는 Google Play의 고도화 앱(`com.selluplabs.aiadcast.next`), 아이폰은 aiadcast 웹(`studioUrl`)으로 가고, PC는 웹과 앱 QR을 고르는 창을 엽니다. 크레딧은 안드로이드 앱에서만 팔기 때문에 안드로이드 손님은 웹으로 보내지 않습니다. 초기 모델 앱(`kr.co.beehivecorp.aiadcast`)은 연결하지 않습니다. 필요하면 `.env.example`을 참고하여 공개 환경변수 `VITE_CONTACT_EMAIL`, `VITE_PLAY_URL`로 변경할 수 있습니다. 값은 빌드 시 포함되며 변경 후 다시 빌드해야 합니다. `VITE_` 환경변수에 비밀키를 넣지 마세요.

## 문의 동작

문의 양식은 필수 항목을 검증한 후 사용자의 이메일 앱에 받는 사람, 제목, 내용을 전달합니다. 사용자가 이메일 앱에서 직접 발송하는 방식이며, 자동 발송 서버나 문의 데이터베이스는 없습니다. 이메일 앱이 없는 경우 문의 내용을 복사할 수 있습니다. 작성 정보는 홈페이지에 저장하지 않습니다.

## 사실과 시각 자료

- 특허는 **출원** 단계로 표시합니다. 등록 특허나 벤처기업 확인을 받은 회사라고 표기하지 않습니다.
- 연구개발 조직은 사용자가 확인한 **연구개발전담부서**로 표기합니다.
- 9:16 결과물은 카드뉴스·원페이지 릴스에 활용하는 **이미지**입니다. 자동 동영상 생성 기능으로 소개하지 않습니다.
- 원페이지 모션은 형식을 보여 주려고 만든 **샘플**입니다. 고객사 의뢰 작업으로 소개하지 않고, 앱의 원페이지 모션 기능이 출시되기 전에는 “출시 준비 중”으로 표시합니다. 영상은 카드가 화면에 보일 때만 내려받아 재생하며, 동작 줄이기나 데이터 절약 설정에서는 정지 화면을 보여 줍니다.
- 이미지 생성 모델 자체는 이 회사 홈페이지에서 실행하지 않습니다. 상단과 사례 섹션의 제작 버튼은 aiadcast 웹으로 연결하고 Android 설치 안내는 기존 Google Play 주소를 사용합니다.
- 원페이지 아카이브는 사용자가 제공한 ZIP의 **실제 aiadcast 생성 포장재 이미지 60장**을 포함합니다. 박스 20장, 쇼핑백 10장, 스티커·라벨 10장, 비닐·파우치 10장, 용기 10장입니다. 처음 제공된 71장 중 포장재 외 제품 11장은 포장재 중심으로 정리하면서 삭제했습니다. 원본 PNG를 변경 없이 보존하며 출처 파일명과 SHA-256을 `public/images/examples/provenance.json`에 기록했습니다.
- 대표 원페이지 30장은 aiadcast-next 운영 브랜치의 홈 예시 목록(eb1e48f)과 같은 순서로 표시합니다. 캐러셀은 제공된 ‘캐러셀 광고 사례 10가지.zip’의 10세트 46장을 각 파일의 마지막 숫자 순으로 배치했고, 이후 골프 풀세트와 기업회생·법인파산 법률 상담 2세트(각 6장)를 추가했습니다. 골프 세트는 구매 안내 장이 마지막에 오도록 배치했습니다. `public/images/campaigns/`에는 원본 비율을 유지한 WebP와 표지 미리보기가 있습니다.
- 아카이브 카테고리는 박스, 쇼핑백, 스티커·라벨, 비닐·파우치, 용기입니다. 카테고리마다 제공된 사례의 비율만 선택할 수 있습니다. 용기 사례는 모두 9:16이며, 2:3 이미지가 있는 것처럼 표시하지 않습니다. 모든 이미지는 원본 종횡비를 유지합니다.
- 첫 화면·목록·활용 예시는 640px 이하의 WebP 미리보기를 사용하고 확대 보기에서 원본을 불러옵니다. 목록은 첫 8장부터 12장씩 더 보거나 전체를 펼칠 수 있으며 필요한 이미지만 지연 로드합니다. 60장 원본은 약 125.1 MB, 미리보기 전체는 약 6.2 MB입니다. 미리보기는 `node scripts/generate-previews.mjs`로 다시 만들 수 있습니다. 예시 추가 시 원본, 데이터, provenance와 미리보기를 함께 갱신하세요. 생성 이미지에 들어 있는 상품·가격·연락처는 사례의 일부이며, 홈페이지에서 해당 제품을 판매하지 않습니다. 원본 ZIP은 저장소에 넣지 않습니다.
- 활용 화면은 실제 생성 이미지를 HTML/CSS로 배치한 설명용 예시입니다. 명함·QR 편집, 블로그 작성, Instagram 영상 편집·게시, 쇼핑몰 구성, 인쇄는 해당 채널의 도구에서 별도로 진행합니다. 앱이 이 모든 작업을 자동 실행한다고 표현하지 않습니다.
- `AppInstall`의 QR은 `src/config.ts`의 Google Play 주소를 그대로 인코딩합니다. 모바일에서는 직접 설치 링크를 제공하고 QR 안내를 숨깁니다.
- 첨부 사업계획서의 매출·자금 조달·개인별 인사 정보와 앱의 결제 이력·개인 계정 화면은 홈페이지에 포함하지 않습니다. 원본 사업계획서도 이 저장소에 넣지 않습니다.

## 배포

현재 사이트는 GitHub와 연결된 **Cloudflare Workers**의 정적 사이트로 공개되어 있습니다. 기존 프로젝트에서 `main`의 업데이트를 자동 배포하도록 설정한 상태를 유지합니다. 빌드 명령은 `npm run build`, 정적 파일은 `dist/`입니다. 수정본 공개를 위해 Pages 프로젝트를 새로 만들 필요는 없습니다.

처음부터 별도 Pages 프로젝트를 만드는 경우에는 [Cloudflare Pages 배포 안내](docs/CLOUDFLARE-PAGES.md)를 참고할 수 있습니다.

[PC 첫 화면](docs/previews/desktop-hero.png) · [모바일 첫 화면](docs/previews/mobile-hero.png)

`npm run build` 후 생성되는 `dist/` 폴더를 정적 웹 호스팅에 배포합니다. 현재 페이지는 섹션 앵커를 사용하는 단일 페이지이므로 별도 API 서버나 데이터베이스가 필요하지 않습니다. 글꼴과 앱 이미지는 자체 호스팅하며 외부 이미지 CDN에 의존하지 않습니다.

도메인을 변경할 때는 `index.html`의 canonical, `og:url`, `og:image` 주소도 함께 변경하세요. 소셜 공유 이미지는 `public/images/studio-preview.jpg`입니다.

Codex 환경의 **저장 및 게시**는 개발 환경을 재사용하기 위한 기능입니다. 회사 홈페이지를 일반 방문자에게 공개하는 웹 배포와는 별도입니다.

## 대표 주소와 검색 설정

대표 주소는 `https://www.selluplabs.com/`입니다. 한국어 canonical과 ko/x-default는 `/`, 영어 canonical과 en은 `/?lang=en`입니다. `/?lang=ko`는 기존 공유 링크로 유지하되 canonical은 `/`를 가리킵니다. 저장된 영어 설정을 복원하면 URL도 `?lang=en`으로 맞춥니다.

`worker/index.js`가 HTTP 및 apex 요청을 경로·쿼리를 보존하는 308로 대표 HTTPS 주소에 보냅니다. 임시 workers.dev 주소도 대표 주소로 이동합니다. `wrangler.jsonc`는 기존 `selluplabs-homepage` Worker와 `dist/` 정적 파일을 사용하며 도메인·DNS·라우트 설정은 대시보드의 기존 설정을 유지합니다. `main` push → 기존 Workers Builds 자동 배포 방식을 유지합니다. Pages로 전환하지 않습니다.

영어 요청은 Worker가 초기 HTML 메타데이터를 영어로 변환하므로 JavaScript를 실행하지 않는 공유 봇도 영어 canonical/title/description을 받습니다. `/sitemap.xml`에는 한국어·영어 홈페이지와 기존 `/younghwa/`가 포함됩니다. 다운로드 자료의 기존 noindex 헤더와 파일은 유지합니다.

검증: `npm run build`, `node --test tests/worker-routing.mjs`, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test`. 로컬 Worker 확인은 `npx wrangler dev --local`을 사용합니다. 운영 배포 후 HTTP/HTTPS × apex/www, 언어 메타데이터, robots/sitemap MIME 타입, 영화패키지와 다운로드를 다시 확인해야 합니다. Google/Naver 소유 확인·사이트맵 제출과 색인 반영은 별도입니다.

## 주문 페이지와 카드 결제

`/order/`에서 모션 광고 제작을 주문합니다. 화면은 `public/order/`, 접수와 결제는 `worker/orders.js`, 관리 화면은 `/admin/`의 주문 탭입니다. 가격은 `worker/orders.js`의 `PLANS`가 기준이고, 화면 가격이 다르면 `tests/order.spec.ts`가 실패합니다.

취소·환불은 `/admin/` 주문 카드에서 계산합니다. 손님이 시안을 확인하면 "시안 승인 받음"을 눌러 두고, 환불할 때 이유와 시작한 수량을 고르면 이용약관 제6조의2에 따라 금액이 나옵니다(`refundQuote`). 이 화면은 돈을 보내지 않습니다. 계좌이체는 직접 보낸 뒤 기록하고, 카드는 계산 내역만 남기고, 나이스페이 관리자에서 취소하면 웹훅이 환불액을 기록합니다.

카드 결제는 나이스페이(Server 승인, Basic 인증)를 씁니다. 아래 값을 Cloudflare의 Variables and Secrets에 모두 Secret으로 넣어야 열리고(일반 변수는 다음 배포 때 지워집니다), 없으면 계좌이체 주문만 받습니다. 키는 저장소에 넣지 않습니다.

- `NICEPAY_MODE`: `test`면 `/order/?card=test`에서만 카드가 보이고, `live`면 모든 손님에게 보입니다.
- `NICEPAY_CLIENT_ID`, `NICEPAY_SECRET_KEY`: 나이스페이 관리자에서 발급한 키
- 웹훅 주소: `https://www.selluplabs.com/api/payments/nicepay/webhook`

카카오톡 문의: `contact.json`의 `kakaoChatUrl`에 채널 채팅 주소(`https://pf.kakao.com/_…/chat`)를 넣으면 주문 페이지와 홈페이지에 "카톡 문의" 버튼이 나타납니다. 비어 있으면 보이지 않습니다.

새 주문이나 문의가 들어오면 `/admin/`에서 알림을 켠 기기로 웹 푸시를 보냅니다(`worker/alerts.js`). 별도 계정이나 비용이 없고, 알림에는 손님 정보를 담지 않습니다.

`npm run test:worker`가 접수, 결제 승인, 망취소, 웹훅을 점검합니다.
