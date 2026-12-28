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
      paid: [["done", "전달 완료"], ["cancelled", "환불·취소로 표시", true]],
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
    const buttons = element("div", "actions");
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
