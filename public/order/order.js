// Made-to-order ads. The server decides the price from the plan id; the
// amounts here are for display and must match worker/orders.js.
{
  const $ = (id) => document.getElementById(id);
  // [name, price, pieces made one by one, for partial refunds]
  const plans = {
    "onepage-1": ["원페이지 이미지 1장", 33000, 1],
    "onepage-5": ["원페이지 이미지 5장", 150000, 5],
    "carousel-5": ["캐러셀 5장 1세트", 99000, 1],
    "carousel-10": ["캐러셀 10장 1세트", 176000, 1],
    "detail-6": ["상세페이지 6섹션", 198000, 1],
    "detail-10": ["상세페이지 10섹션", 330000, 1],
    "detail-10m": ["상세페이지 10섹션 + 모션 2개", 495000, 1],
    "motion-1": ["영상 1편", 49500, 1],
    "motion-4": ["영상 4편 + 광고 이미지 4장", 196000, 4],
    "motion-8": ["영상 8편 + 광고 이미지 8장", 380000, 8],
  };
  const formats = {
    onepage: {
      note: "JPG·PNG 파일로 드려요. 원본 디자인 파일은 포함되지 않아요. 문구, 색, 배치는 2번까지 고쳐 드려요. 제작 기간은 결제와 사진을 모두 확인한 다음 영업일부터 계산해요.",
      lead: "상품 하나를 한 장에 담은 광고 이미지예요. 스마트스토어 대표 이미지, SNS 광고, 배너에 써요.",
      first: "onepage-1",
      piece: "이미지",
      points: ["광고에 넣을 문구", "예: 10개 29,900원, 당일배송"],
      taste: "취향 수정: 문구, 색, 배치를 2번까지 고쳐 드립니다. 승인 뒤 상품이나 구성을 바꾸면 새 주문입니다.",
    },
    carousel: {
      note: "JPG·PNG 파일로 드려요. 원본 디자인 파일은 포함되지 않아요. 문구, 색, 배치는 2번까지 고쳐 드려요. 제작 기간은 결제와 사진을 모두 확인한 다음 영업일부터 계산해요.",
      lead: "인스타그램 게시물로 넘겨 보는 여러 장짜리 이미지예요.",
      first: "carousel-5",
      piece: "세트",
      points: ["카드에 담을 내용", "예: 신제품 소개, 사용법 3단계, 이벤트 안내"],
      taste: "취향 수정: 문구, 색, 배치를 세트마다 2번까지 고쳐 드립니다. 승인 뒤 주제나 장수를 바꾸면 새 주문입니다.",
    },
    detail: {
      note: "긴 JPG와 섹션별로 나눈 JPG로 드려요(모션 구성은 MP4 포함). 원본 디자인 파일은 포함되지 않아요. 문구, 색, 배치는 2번까지 고쳐 드려요. 제작 기간은 결제와 사진을 모두 확인한 다음 영업일부터 계산해요.",
      lead: "쿠팡·스마트스토어에 바로 올리는 상품 상세페이지예요. 기획과 문구까지 함께 만들어요.",
      first: "detail-6",
      piece: "상세페이지",
      points: ["상품 특징", "예: 핵심 특징 3가지, 구성품, 인증 내용"],
      taste: "취향 수정: 문구, 색, 배치를 2번까지 고쳐 드립니다. 승인 뒤 상품이나 섹션 구성을 바꾸면 새 주문입니다.",
    },
    motion: {
      note: "8초 세로 영상(MP4)이고 소리는 없어요. 문구, 색, 속도는 한 편에 2번까지 고쳐 드려요. 제작 기간은 결제와 사진을 모두 확인한 다음 영업일부터 계산해요.",
      lead: "상품 사진으로 만드는 8초 세로 광고 영상이에요. 릴스, 쇼츠, 틱톡에 바로 올려요.",
      first: "motion-1",
      piece: "영상",
      points: ["광고에 넣을 문구", "예: 10개 29,900원, 당일배송"],
      taste: "취향 수정: 문구, 색, 속도를 한 편에 2번까지 고쳐 드립니다. 승인 뒤 상품이나 장면을 바꾸면 새 주문입니다.",
    },
  };
  // Launch offer, checked again on the server: 20% off image orders, first ten.
  const LAUNCH_RATE = 0.2;
  const launchPrice = (price) => Math.round((price * (1 - LAUNCH_RATE)) / 100) * 100;
  let launchLeft = 0;
  const MAX_PHOTOS = 10;
  const MAX_BYTES = 1_400_000;
  const MAX_TOTAL_BYTES = 4_200_000; // all photos of one order together
  const form = $("order");
  const fields = form.elements;
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  let photos = [];
  let requestId = crypto.randomUUID();
  let replaces = "";

  const format = () => fields.plan.value.split("-")[0];
  const launchOn = () => format() !== "motion" && launchLeft > 0 && fields.launch.checked;
  const price = () => {
    const amount = plans[fields.plan.value][1];
    return launchOn() ? launchPrice(amount) : amount;
  };
  function showFormat() {
    const kind = formats[fields.format.value];
    document.querySelectorAll(".plan").forEach((node) => (node.hidden = node.dataset.format !== fields.format.value));
    if (format() !== fields.format.value) fields.plan.value = kind.first;
    $("format-lead").textContent = kind.lead;
    $("plan-note").textContent = kind.note;
    $("points-label").firstChild.textContent = kind.points[0] + " ";
    $("points").placeholder = kind.points[1];
    $("refund-taste").textContent = kind.taste;
  }
  // Pictures come in the size of the place they are for; the first is chosen.
  const sizeInput = () => document.querySelector(`.size[data-format="${format()}"] input:checked`);
  const SIZE_NOTE = "한 주문은 한 가지 규격으로 만들어요. 여러 규격이 필요하면 주문 전에 문의해 주세요.";
  const DETAIL_NOTE = "세로 길이는 내용에 맞춰 정해요.";
  function showSize() {
    $("size-note").textContent = format() === "detail" ? DETAIL_NOTE : SIZE_NOTE;
    fields.sizeNote.placeholder = format() === "detail" ? "예: 자사몰, 가로 1000px" : "예: 네이버 배너 1250×560";
    const nodes = [...document.querySelectorAll(".size")];
    nodes.forEach((node) => (node.hidden = node.dataset.format !== format()));
    const own = nodes.filter((node) => !node.hidden);
    $("sizes").hidden = own.length === 0;
    if (own.length && !sizeInput()) own[0].querySelector("input").checked = true;
    const chosen = sizeInput();
    $("size-other").hidden = !chosen?.value.endsWith("-other");
    const box = chosen?.closest(".size");
    $("sum-size").textContent = !box
      ? ""
      : box.querySelector("strong").textContent +
        ($("size-other").hidden ? ` · ${box.querySelector(".size-detail").textContent}` : "");
  }
  function showPlan() {
    showSize();
    const [name, , units] = plans[fields.plan.value];
    const kind = formats[format()];
    const offer = format() !== "motion" && launchLeft > 0;
    $("launch-box").hidden = !offer;
    document.querySelectorAll(".plan").forEach((node) => {
      const amount = plans[node.querySelector("input").value][1];
      const box = node.querySelector(".plan-price");
      if (offer && fields.launch.checked && node.dataset.format !== "motion")
        box.innerHTML = `<s><span class="sr-only">정가 </span>${won(amount)}</s> <span class="sr-only">런칭 특가 </span>${won(launchPrice(amount))}`;
      else box.textContent = won(amount);
    });
    const label = name + (launchOn() ? " (런칭 특가)" : "");
    $("sum-name").textContent = $("bar-name").textContent = label;
    $("sum-price").textContent = $("bar-price").textContent = won(price());
    $("many").hidden = !(fields.plan.value === "motion-8" || fields.plan.value === "onepage-5");
    $("refund-after").textContent = units === 1 ? "환불 불가" : `남은 ${kind.piece}만 환불`;
    $("refund-rest").hidden = units === 1;
    $("refund-rest").textContent = `남은 ${kind.piece}: 만들기 시작하지 않은 ${kind.piece}${kind.piece === "영상" ? "은" : "는"} ${kind.piece === "영상" ? "1편" : "1장"}당 ${won(price() / units)}씩 환불합니다.`;
    $("refund-fix").textContent = `무료 수정: 상품 모양, 글자, 가격이 승인한 시안과 다를 때 해 드립니다. 바로잡지 못하면 그 ${kind.piece} 값을 환불합니다.`;
    showButton();
  }
  function showButton() {
    $("submit").textContent = `${won(price())} ${fields.method.value === "card" ? "결제하기" : "주문 신청하기"}`;
  }
  form.addEventListener("change", (event) => {
    requestId = crypto.randomUUID(); // changed content is a new order
    if (event.target.name === "format") showFormat();
    showPlan();
  });
  if (location.hash === "#refund") $("refund-more").open = true;
  // A link can open the page with a kind or a plan already chosen:
  // /order/?type=detail or /order/?plan=motion-4
  const params = new URLSearchParams(location.search);
  const asked = params.get("plan");
  const askedType = params.get("type");
  if (Object.hasOwn(plans, asked ?? "")) fields.plan.value = asked;
  else if (Object.hasOwn(formats, askedType ?? "")) fields.plan.value = formats[askedType].first;
  fields.format.value = format();
  showFormat();
  showPlan();

  // The bar leads to the form and leaves once the visitor is filling it in.
  new IntersectionObserver(
    () => {
      const passed = $("order").getBoundingClientRect().top < innerHeight * 0.4;
      $("bar").classList.toggle("is-hidden", passed || !$("done").hidden);
    },
    { threshold: Array.from({ length: 101 }, (_, i) => i / 100) },
  ).observe($("order"));

  // Photos are shrunk on the phone (up to 2000px JPEG) before they are sent.
  const STEPS = [[2000, 0.9], [2000, 0.8], [1600, 0.8], [1600, 0.65], [1200, 0.7], [1000, 0.6], [1000, 0.4]];
  async function shrink(file, limit = MAX_BYTES) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      for (const [side, quality] of STEPS) {
        const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", quality));
        if (blob && blob.size <= limit) return blob;
      }
      throw new Error("too large");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  // Many large photos share one limit, so only the larger ones shrink further.
  async function fitPhotos() {
    const total = photos.reduce((sum, blob) => sum + blob.size, 0);
    if (total <= MAX_TOTAL_BYTES) return photos;
    const share = Math.floor(MAX_TOTAL_BYTES / photos.length);
    const fitted = [];
    for (const blob of photos) fitted.push(blob.size <= share ? blob : await shrink(blob, share));
    return fitted;
  }
  function drawPhotos() {
    $("photos").querySelectorAll(".photo").forEach((node) => {
      URL.revokeObjectURL(node.querySelector("img").src);
      node.remove();
    });
    photos.forEach((blob, index) => {
      const node = document.createElement("div");
      node.className = "photo";
      const image = document.createElement("img");
      image.src = URL.createObjectURL(blob);
      image.alt = `상품 사진 ${index + 1}`;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.setAttribute("aria-label", `사진 ${index + 1} 빼기`);
      remove.addEventListener("click", () => {
        photos.splice(index, 1);
        requestId = crypto.randomUUID();
        drawPhotos();
        $("files").focus();
      });
      node.append(image, remove);
      $("photos").insertBefore(node, $("add"));
    });
    $("add").hidden = photos.length >= MAX_PHOTOS;
  }
  $("files").addEventListener("change", async () => {
    const chosen = [...$("files").files];
    $("files").value = "";
    let message = "";
    if (chosen.length > MAX_PHOTOS - photos.length) message = `사진은 ${MAX_PHOTOS}장까지 보낼 수 있어요.`;
    $("submit").disabled = true;
    for (const file of chosen.slice(0, MAX_PHOTOS - photos.length)) {
      try {
        photos.push(await shrink(file));
      } catch {
        message = "열 수 없는 사진이 있어요. JPG나 PNG 사진으로 골라 주세요.";
      }
    }
    $("submit").disabled = false;
    $("files-error").textContent = message;
    drawPhotos();
  });

  function check() {
    let first = null;
    const mark = (input, message) => {
      input.setAttribute("aria-invalid", String(Boolean(message)));
      input.closest(".field").querySelector(".error").textContent = message;
      if (message) first ??= input;
    };
    const other = !$("size-other").hidden;
    mark(fields.sizeNote, !other || fields.sizeNote.value.trim() ? "" : "올릴 곳이나 규격을 적어 주세요.");
    mark(fields.product, fields.product.value.trim() ? "" : "상품이나 서비스 이름을 적어 주세요.");
    mark(fields.name, fields.name.value.trim() ? "" : "이름이나 회사명을 적어 주세요.");
    const digits = fields.phone.value.replace(/\D/g, "");
    mark(fields.phone, /^(01\d{8,9}|821\d{8,9})$/.test(digits) ? "" : "휴대폰 번호를 다시 확인해 주세요.");
    mark(fields.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.value.trim()) ? "" : "이메일 주소를 다시 확인해 주세요.");
    const agreed = fields.agree.checked && fields.rights.checked;
    $("form-error").textContent = agreed ? "" : "두 가지 확인 항목에 모두 표시해 주세요.";
    if (!agreed) first ??= fields.agree.checked ? fields.rights : fields.agree;
    first?.focus();
    return !first;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!check()) return;
    const button = $("submit");
    button.disabled = true;
    button.textContent = "보내는 중…";
    const data = new FormData();
    for (const name of ["plan", "method", "product", "points", "name", "phone", "email"])
      data.set(name, fields[name].value);
    if (sizeInput()) data.set("size", fields.size.value);
    if (!$("size-other").hidden) data.set("sizeNote", fields.sizeNote.value);
    if (launchOn()) data.set("launch", "yes");
    data.set("agree", "yes");
    data.set("rights", "yes");
    data.set("requestId", requestId);
    data.set("replaces", replaces);
    let message = "지금은 주문을 저장하지 못했어요. 잠시 후 다시 누르거나 010-5635-6211로 연락해 주세요.";
    try {
      (await fitPhotos()).forEach((blob, index) => data.append("photos", blob, `photo-${index + 1}.jpg`));
      const response = await fetch("/api/orders", { method: "POST", body: data });
      if (response.ok) {
        const order = await response.json();
        if (order.payment) return await openCard(order.payment);
        return finish("transfer", order.number, photos.length > 0, order);
      }
      if (response.status === 400) message = "입력한 내용과 사진을 다시 확인해 주세요.";
      if (response.status === 429) message = "짧은 시간에 주문이 많이 들어왔어요. 잠시 후 다시 눌러 주세요.";
      if (response.status === 409) {
        const { error } = await response.json();
        message =
          error === "in_payment"
            ? "앞에서 연 결제를 처리하고 있어요. 다시 결제하지 말고 010-5635-6211로 확인해 주세요."
            : error === "launch_full"
              ? "런칭 특가가 방금 마감됐어요. 정가로 주문하려면 다시 눌러 주세요."
              : "지금은 카드로 결제할 수 없어요. 계좌이체를 골라 주세요.";
        if (error === "launch_full") {
          launchLeft = 0;
          fields.launch.checked = false;
          showPlan();
        }
      }
    } catch {}
    release(message);
  });

  function release(message) {
    $("form-error").textContent = message;
    $("submit").disabled = false;
    showButton();
  }

  // What the visitor typed survives the trip to the card window and back.
  // Photos are not kept; they are already saved with the order.
  const DRAFT = "sellup-order";
  const DRAFT_FIELDS = ["plan", "size", "sizeNote", "product", "points", "name", "phone", "email"];
  const DRAFT_CHECKS = ["launch"];
  const store = (work) => {
    try {
      return work(sessionStorage);
    } catch {
      return null;
    }
  };

  function loadCardWindow() {
    if (window.AUTHNICE) return Promise.resolve();
    return new Promise((done, fail) => {
      const script = document.createElement("script");
      script.src = "https://pay.nicepay.co.kr/v1/js/";
      script.onload = done;
      script.onerror = fail;
      document.head.append(script);
    });
  }
  async function openCard(payment) {
    store((s) =>
      s.setItem(
        DRAFT,
        JSON.stringify({
          photos: photos.length,
          ...Object.fromEntries(DRAFT_FIELDS.map((n) => [n, fields[n].value])),
          ...Object.fromEntries(DRAFT_CHECKS.map((n) => [n, fields[n].checked])),
        }),
      ),
    );
    const failed = "결제가 끝나지 않았어요. 돈은 빠져나가지 않았으니 다시 시도해 주세요.";
    try {
      await loadCardWindow();
    } catch {
      return release("카드 결제창을 열지 못했어요. 잠시 후 다시 시도하거나 계좌이체를 골라 주세요.");
    }
    window.AUTHNICE.requestPay({ ...payment, fnError: () => release(failed) });
    // The window can be closed without any notice, so the button works again.
    // The next order takes the place of this one.
    replaces = requestId;
    requestId = crypto.randomUUID();
    release("");
  }

  // What happens next, by kind of order; "영상" is used for motion ads only.
  const making = () =>
    format() === "motion"
      ? ["광고 이미지를 먼저 보여 드려요.", "승인하신 이미지로 영상을 만들어 이메일로 보내 드려요."]
      : ["시안을 먼저 보여 드려요.", "승인하시면 완성 파일을 이메일로 보내 드려요."];
  const outcomes = {
    transfer: ["주문을 받았어요.", (sent, bank) => [bank ? "위 계좌로 입금해 주세요." : "확인한 뒤 입금 계좌를 문자로 보내 드려요.", ...later(sent), "입금이 확인되면 " + making()[0]]],
    paid: ["결제가 끝났어요.", (sent) => [...later(sent), ...making()]],
    check: ["결제를 확인하고 있어요.", () => ["카드사 답이 늦어지고 있어요. 다시 결제하지 마세요.", "결과를 확인해 문자로 알려 드려요."]],
  };
  const later = (sent) => (sent ? [] : ["상품 사진은 help@selluplabs.com으로 주문번호와 함께 보내 주세요."]);
  function finish(kind, number, sent, { bank, amount } = {}) {
    const [title, steps] = outcomes[kind];
    $("done-title").textContent = title;
    $("done-id").textContent = number;
    $("done-steps").replaceChildren(
      ...steps(sent, bank).map((text) => Object.assign(document.createElement("li"), { textContent: text })),
    );
    $("bank").hidden = !bank;
    if (bank) {
      $("bank-amount").textContent = won(amount);
      $("bank-name").textContent = bank.name;
      $("bank-account").textContent = bank.account;
      $("bank-holder").textContent = bank.holder;
      $("bank-copy").onclick = async () => {
        try {
          await navigator.clipboard.writeText(bank.account);
          $("bank-copy").textContent = "복사했어요";
        } catch {
          $("bank-copy").textContent = "번호를 길게 눌러 복사해 주세요";
        }
      };
    }
    form.hidden = true;
    document.querySelector(".hero").hidden = true;
    $("bar").classList.add("is-hidden");
    $("done").hidden = false;
    scrollTo(0, 0);
    $("done").focus();
  }

  // Back from the card window: /order/?result=paid&number=S261228-7KQ2MD
  const query = new URLSearchParams(location.search);
  const result = query.get("result");
  if (result) {
    const draft = store((s) => JSON.parse(s.getItem(DRAFT) || "null"));
    const number = query.get("number") ?? "";
    history.replaceState(null, "", "/order/");
    if ((result === "paid" || result === "check") && /^S\d{6}-[2-9A-Z]{6}$/.test(number)) {
      store((s) => s.removeItem(DRAFT));
      if (Object.hasOwn(plans, draft?.plan ?? "")) fields.plan.value = draft.plan;
      finish(result, number, (draft?.photos ?? 1) > 0);
    } else {
      for (const name of DRAFT_FIELDS) if (typeof draft?.[name] === "string") fields[name].value = draft[name];
      for (const name of DRAFT_CHECKS) if (typeof draft?.[name] === "boolean") fields[name].checked = draft[name];
      fields.format.value = format();
      showFormat();
      showPlan();
      $("form-error").textContent =
        "결제가 끝나지 않았어요. 다시 시도해 주세요." + (draft?.photos ? " 사진은 다시 골라 주세요." : "");
      document.querySelector(".pay").scrollIntoView();
    }
  }

  // Card payment appears once it is live. While it is being tested it shows
  // only at /order/?card=test.
  fetch("/api/orders/options")
    .then((response) => response.json())
    .then(({ card, kakao, bank, launchLeft: left }) => {
      if (bank) $("transfer-note").textContent = "주문하면 입금 계좌가 바로 나와요.";
      launchLeft = Number.isInteger(left) ? left : 0;
      $("launch-left").textContent = launchLeft > 0 ? ` · 남은 ${launchLeft}건` : "";
      showPlan();
      if (kakao) {
        $("kakao").href = kakao;
        $("kakao").hidden = false;
      }
      const testing = card === "test" && (query.get("card") === "test" || result);
      if (card !== "live" && !testing) return;
      $("method-card").hidden = false;
      if (testing) $("card-note").textContent = "테스트 결제입니다. 실제로 돈이 빠져나가지 않습니다.";
      fields.method.value = "card";
      showButton();
    })
    .catch(() => {});
}
