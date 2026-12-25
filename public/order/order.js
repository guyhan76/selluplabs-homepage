// Motion ad orders. The server decides the price from the plan id; the amounts
// here are for display and must match worker/orders.js.
{
  const $ = (id) => document.getElementById(id);
  const plans = {
    "motion-1": ["영상 1편", 49500],
    "motion-4": ["영상 4편 + 광고 이미지 4장", 196000],
    "motion-8": ["영상 8편 + 광고 이미지 8장", 380000],
  };
  const MAX_PHOTOS = 10;
  const MAX_BYTES = 1_400_000;
  const MAX_TOTAL_BYTES = 4_200_000; // all photos of one order together
  const form = $("order");
  const fields = form.elements;
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  let photos = [];
  let requestId = crypto.randomUUID();
  let replaces = "";

  // Clips: play only on screen; stay still for reduced motion or data saver.
  const clips = [...document.querySelectorAll("video")];
  const still =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    navigator.connection?.saveData === true;
  if (still) {
    for (const clip of clips) clip.poster = clip.dataset.still;
    $("pause").hidden = true;
  } else {
    let paused = false;
    const visible = new Set();
    const sync = () => {
      for (const clip of clips) {
        if (!paused && visible.has(clip)) clip.play().catch(() => {});
        else clip.pause();
      }
    };
    const watch = new IntersectionObserver(
      (entries) => {
        for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
        sync();
      },
      { threshold: 0.5 },
    );
    clips.forEach((clip) => watch.observe(clip));
    $("pause").addEventListener("click", () => {
      paused = !paused;
      $("pause").setAttribute("aria-pressed", String(paused));
      $("pause").textContent = paused ? "영상 재생" : "영상 멈추기";
      sync();
    });
  }

  function showPlan() {
    const [name, price] = plans[fields.plan.value];
    $("sum-name").textContent = $("bar-name").textContent = name;
    $("sum-price").textContent = $("bar-price").textContent = won(price);
    $("many").hidden = fields.plan.value !== "motion-8";
    const videos = Number(fields.plan.value.split("-")[1]);
    $("refund-after").textContent = videos === 1 ? "환불 불가" : "남은 영상만 환불";
    $("refund-rest").hidden = videos === 1;
    $("refund-rest").textContent = `남은 영상: 만들기 시작하지 않은 영상은 1편당 ${won(price / videos)}씩 환불합니다.`;
    showButton();
  }
  function showButton() {
    const price = won(plans[fields.plan.value][1]);
    $("submit").textContent = `${price} ${fields.method.value === "card" ? "결제하기" : "주문 신청하기"}`;
  }
  form.addEventListener("change", () => {
    requestId = crypto.randomUUID(); // changed content is a new order
    showPlan();
  });
  if (location.hash === "#refund") $("refund-more").open = true;
  // A link can open the page with a plan already chosen: /order/?plan=motion-4
  const asked = new URLSearchParams(location.search).get("plan");
  if (Object.hasOwn(plans, asked ?? "")) fields.plan.value = asked;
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
    for (const name of ["plan", "method", "product", "points", "name", "phone", "email", "website"])
      data.set(name, fields[name].value);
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
        return finish("transfer", order.number, photos.length > 0);
      }
      if (response.status === 400) message = "입력한 내용과 사진을 다시 확인해 주세요.";
      if (response.status === 429) message = "짧은 시간에 주문이 많이 들어왔어요. 잠시 후 다시 눌러 주세요.";
      if (response.status === 409)
        message =
          (await response.json()).error === "in_payment"
            ? "앞에서 연 결제를 처리하고 있어요. 다시 결제하지 말고 010-5635-6211로 확인해 주세요."
            : "지금은 카드로 결제할 수 없어요. 계좌이체를 골라 주세요.";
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
  const DRAFT_FIELDS = ["plan", "product", "points", "name", "phone", "email"];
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
      s.setItem(DRAFT, JSON.stringify({ photos: photos.length, ...Object.fromEntries(DRAFT_FIELDS.map((n) => [n, fields[n].value])) })),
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

  const outcomes = {
    transfer: ["주문을 받았어요.", (sent) => ["확인한 뒤 입금 계좌를 문자로 보내 드려요.", ...later(sent), "입금이 확인되면 광고 이미지를 먼저 보여 드려요."]],
    paid: ["결제가 끝났어요.", (sent) => [...later(sent), "광고 이미지를 먼저 보여 드려요.", "승인하신 이미지로 영상을 만들어 이메일로 보내 드려요."]],
    check: ["결제를 확인하고 있어요.", () => ["카드사 답이 늦어지고 있어요. 다시 결제하지 마세요.", "결과를 확인해 문자로 알려 드려요."]],
  };
  const later = (sent) => (sent ? [] : ["상품 사진은 selluplabs@gmail.com으로 주문번호와 함께 보내 주세요."]);
  function finish(kind, number, sent) {
    const [title, steps] = outcomes[kind];
    $("done-title").textContent = title;
    $("done-id").textContent = number;
    $("done-steps").replaceChildren(
      ...steps(sent).map((text) => Object.assign(document.createElement("li"), { textContent: text })),
    );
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
      finish(result, number, (draft?.photos ?? 1) > 0);
    } else {
      for (const name of DRAFT_FIELDS) if (typeof draft?.[name] === "string") fields[name].value = draft[name];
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
    .then(({ card, kakao }) => {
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
