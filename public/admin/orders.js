// Orders for the owner. Talks to /api/admin/orders (worker/orders.js); the
// sign-in itself is handled by admin.js. Every value is shown with textContent.
{
  const $ = (id) => document.getElementById(id);
  const states = {
    awaiting: "결제 안 함",
    approving: "결제 확인 필요",
    check: "결제 확인 필요",
    new: "입금 기다림",
    paid: "결제 완료",
    done: "전달 완료",
    cancelled: "취소",
  };
  // [new state, button, needs a second press]
  const actions = {
    transfer: {
      new: [["paid", "입금 확인"], ["cancelled", "주문 취소", true]],
      paid: [["done", "전달 완료"]],
    },
    card: {
      paid: [["done", "전달 완료"]],
      check: [["paid", "결제된 주문으로 표시", true], ["cancelled", "결제 안 됨으로 표시", true]],
      approving: [["paid", "결제된 주문으로 표시", true], ["cancelled", "결제 안 됨으로 표시", true]],
    },
  };
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const link = (href, text) => Object.assign(element("a", "", text), { href });
  let view = "orders";
  let signedIn = false;
  let filter = "open";

  function place() {
    $("switch").hidden = !signedIn;
    $("orders").hidden = !signedIn || view !== "orders";
    if (signedIn) $("inbox").hidden = view !== "inquiries";
    $("see-orders").toggleAttribute("aria-current", view === "orders");
    $("see-inquiries").toggleAttribute("aria-current", view === "inquiries");
  }

  const day = (iso) => new Date(iso).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
  const piece = (order) =>
    ({ onepage: ["이미지", "장"], motion: ["영상", "편"], carousel: ["세트", "개"] })[order.format] ?? ["상세페이지", "건"];
  const send = (order, path, method, body) =>
    fetch(`/api/admin/orders/${order.number}${path}`, {
      method,
      ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}),
    }).catch(() => null);

  const madeAsOne = (order) => ["carousel", "detail"].includes(order.format);

  // How a refund was worked out, in the same words before and after it is recorded.
  function explain(order, quote) {
    const [name, unit] = piece(order);
    const lines = [`받은 금액 ${won(quote.amount)}`];
    if (quote.reason === "change" && !quote.approved) lines.push("시안 승인 전이라 전액 환불");
    else if (quote.reason === "change" && quote.kept === quote.units)
      lines.push(
        order.status === "done" ? "이미 전달해 단순 변심 환불은 없음"
          : madeAsOne(order) ? "한 번에 만드는 상품이라 시안 승인 뒤에는 단순 변심 환불이 없음"
            : "모두 제작을 시작해 단순 변심 환불은 없음",
      );
    else if (quote.kept)
      lines.push(`${quote.reason === "change" ? "제작을 시작한" : "제대로 전달한"} ${name} ${quote.kept}${unit} 값 −${won(quote.keptAmount)}`);
    else lines.push(quote.reason === "change" ? "제작을 시작하지 않아 전액 환불" : "전달하지 못해 전액 환불");
    if (quote.refunded) lines.push(`이미 환불한 금액 −${won(quote.refunded)}`);
    return lines;
  }

  function refundForm(order) {
    const box = element("details", "refund");
    box.append(element("summary", "", "취소·환불 금액 계산"));
    const field = (text, options) => {
      const label = element("label");
      const select = element("select");
      label.append(element("span", "", text));
      for (const [value, name] of options) select.append(Object.assign(element("option", "", name), { value }));
      label.append(select);
      box.append(label);
      return [label, select, label.firstChild];
    };
    const [name, unit] = piece(order);
    const [, reason] = field("환불하는 이유", [
      ["change", "손님의 단순 변심"],
      ["company", "회사 사정이나 바로잡지 못한 불량"],
    ]);
    const counts = Array.from({ length: order.units + 1 }, (_, n) => [n, `${n}${unit}`]);
    const [countLabel, count, countText] = field("", [["", "골라 주세요"], ...counts]);
    const result = element("p", "text");
    result.setAttribute("role", "status");
    const record = element("button", "danger");
    record.type = "button";
    record.hidden = true;
    let quote = null;
    let armed = false;
    let asked = 0;
    async function work() {
      const change = reason.value === "change";
      // Nothing to count before approval, or for work that is made as one piece.
      countLabel.hidden = change && (!order.approved_at || order.status === "done" || madeAsOne(order));
      countText.textContent = change ? `제작을 시작한 ${name}` : `제대로 전달한 ${name}`;
      const turn = (asked += 1);
      quote = null;
      armed = false;
      record.hidden = true;
      if (!countLabel.hidden && !count.value) {
        result.textContent = "수량을 고르면 금액을 계산합니다.";
        return;
      }
      result.textContent = "계산하고 있습니다.";
      const response = await send(order, `/refund?reason=${reason.value}&count=${countLabel.hidden ? 0 : count.value}`, "GET");
      const answer = response?.ok ? await response.json().catch(() => null) : null;
      if (turn !== asked) return;
      if (!answer) {
        result.textContent = "계산하지 못했습니다. 새로고침한 뒤 다시 해 주세요.";
        return;
      }
      quote = answer;
      const next = !quote.due
        ? "돌려드릴 금액이 없습니다."
        : order.method === "card"
          ? `나이스페이 관리자에서 주문번호 ${order.number}의 ${won(quote.due)}을 취소해 주세요. 취소하면 여기에 표시됩니다.`
          : `손님 계좌로 ${won(quote.due)}을 보낸 뒤 아래 버튼을 눌러 주세요. 이 화면에서 돈이 나가지는 않습니다.`;
      const notes = [next];
      if (change && !quote.approved) notes.unshift("손님이 이미 시안을 확인했다면 먼저 ‘시안 승인 받음’을 눌러 주세요. 금액이 달라집니다.");
      if (change && quote.due && quote.kept) notes.push(`제작을 시작한 ${name} ${quote.kept}${unit}은 완성해 보내고 ‘전달 완료’를 눌러 주세요.`);
      result.textContent = [...explain(order, quote), `돌려드릴 금액 ${won(quote.due)}`, "", ...notes].join("\n");
      record.textContent = action();
      record.hidden = !quote.due;
    }
    const action = () => (order.method === "card" ? "계산 내역 남기기" : `${won(quote.due)} 보냄으로 기록`);
    reason.addEventListener("change", () => {
      count.value = ""; // started and delivered are different numbers
      work();
    });
    count.addEventListener("change", work);
    box.addEventListener("toggle", () => box.open && work());
    record.addEventListener("click", async () => {
      if (!quote) return;
      if (!armed) {
        armed = true;
        record.textContent = `한 번 더 누르면 ${action()}`;
        return;
      }
      record.disabled = true;
      const response = await send(order, "/refund", "POST", {
        reason: quote.reason, count: countLabel.hidden ? 0 : Number(count.value), due: quote.due, refunded: quote.refunded, approved: quote.approved,
      });
      await load();
      if (!response?.ok) $("orders-message").textContent = "기록하지 못했습니다. 이미 기록됐는지 주문을 다시 확인해 주세요.";
    });
    box.append(result, record);
    return box;
  }

  function recordedRefund(order) {
    try {
      const quote = JSON.parse(order.refund_note);
      return element("p", "muted", `환불 계산(${day(quote.at)}): ${[...explain(order, quote), `돌려드릴 금액 ${won(quote.due)}`].join(" · ")}`);
    } catch {
      return null;
    }
  }

  function card(order) {
    const item = element("li", "card item" + (["done", "cancelled"].includes(order.status) ? " is-done" : ""));
    const head = element("div", "item-head");
    const time = element("time", "muted", new Date(order.created_at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }));
    time.dateTime = order.created_at;
    head.append(element("span", "type", states[order.status] ?? order.status), time);
    const contacts = element("div", "contacts");
    contacts.append(link("tel:" + order.phone.replace(/[^0-9+]/g, ""), order.phone), link("mailto:" + order.email, order.email));
    const money = [
      won(order.amount),
      order.method === "card" ? "카드" : "계좌이체",
      order.mode === "test" ? "테스트 결제(실제 돈 아님)" : "",
      order.refunded ? `환불 ${won(order.refunded)}` : "",
    ].filter(Boolean);
    item.append(
      head,
      element("h2", "name", order.name),
      contacts,
      element("p", "text", `${order.planName}\n${money.join(" · ")}\n주문번호 ${order.number}`),
      element("p", "text", `상품: ${order.product}${order.size ? `\n규격: ${order.size}` : ""}${order.points ? `\n넣을 문구: ${order.points}` : ""}`),
    );
    if (order.status === "check" || order.status === "approving")
      item.append(element("p", "message", "나이스페이 관리자에서 이 주문번호로 결제됐는지 먼저 확인해 주세요."));
    if (order.photos) {
      const photos = element("div", "photos");
      for (let i = 1; i <= order.photos; i += 1) {
        const open = link(`/api/admin/orders/${order.number}/photos/${i}`, "");
        open.target = "_blank";
        const image = element("img");
        image.src = open.href;
        image.alt = `상품 사진 ${i} 크게 보기`;
        image.loading = "lazy";
        open.append(image);
        photos.append(open);
      }
      item.append(photos);
    } else if (order.status !== "awaiting") item.append(element("p", "muted", "보관 중인 사진이 없습니다."));
    const making = order.status === "paid";
    if (order.approved_at) item.append(element("p", "muted", `${day(order.approved_at)} 시안 승인`));
    const noted = order.refund_note ? recordedRefund(order) : null;
    if (noted) item.append(noted);
    if (making || order.status === "done") item.append(refundForm(order));
    const buttons = element("div", "actions");
    if (making) {
      const approval = element("button", "link-button", order.approved_at ? "시안 승인 취소" : "시안 승인 받음");
      approval.type = "button";
      approval.addEventListener("click", async () => {
        approval.disabled = true;
        const response = await send(order, "/approval", order.approved_at ? "DELETE" : "POST");
        await load();
        if (!response?.ok) $("orders-message").textContent = "바꾸지 못했습니다. 주문 상태를 다시 확인해 주세요.";
      });
      buttons.append(approval);
    }
    for (const [next, label, confirm] of actions[order.method]?.[order.status] ?? []) {
      const button = element("button", confirm ? "danger" : "primary", label);
      button.type = "button";
      let armed = !confirm;
      button.addEventListener("click", async () => {
        if (!armed) {
          armed = true;
          button.textContent = `한 번 더 누르면 ${label}`;
          return;
        }
        button.disabled = true;
        const response = await fetch(`/api/admin/orders/${order.number}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: next }),
        }).catch(() => null);
        await load();
        if (!response?.ok) $("orders-message").textContent = "바꾸지 못했습니다. 주문 상태를 다시 확인해 주세요.";
      });
      buttons.append(button);
    }
    if (buttons.childElementCount) item.append(buttons);
    return item;
  }

  async function load() {
    let data = null;
    try {
      const response = await fetch(`/api/admin/orders?status=${filter}`);
      if (response.ok) data = await response.json();
    } catch {}
    $("orders-message").textContent = data ? "" : "주문을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.";
    if (!data) return;
    $("count-open").textContent = data.open;
    $("orders-list").replaceChildren(...data.orders.map(card));
    $("orders-empty").hidden = data.orders.length > 0;
  }

  document.addEventListener("admin:view", (event) => {
    const now = event.detail === "inbox";
    if (now && !signedIn) load();
    signedIn = now;
    // admin.js shows its own section right after this event.
    queueMicrotask(place);
  });
  $("see-orders").addEventListener("click", () => {
    view = "orders";
    place();
    load();
  });
  $("see-inquiries").addEventListener("click", () => {
    view = "inquiries";
    place();
  });
  const tabs = document.querySelectorAll("[data-orders]");
  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      filter = tab.dataset.orders;
      tabs.forEach((other) => other.setAttribute("aria-selected", String(other === tab)));
      load();
    }),
  );
}
