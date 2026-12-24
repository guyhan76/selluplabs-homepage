// Inquiry inbox for the owner. Talks to /api/admin/* (worker/inquiries.js).
// Every value from the server is shown with textContent, never as HTML.
{
  const $ = (id) => document.getElementById(id);
  const types = {
    service: "광고 이미지 제작",
    detail: "상세페이지 제작",
    shortform: "숏폼 대행",
    partnership: "비즈니스·기술 협력",
    media: "투자·미디어",
    website: "홈페이지 제작",
    other: "기타",
  };
  // Korean numbers (+82 10…, 01012345678) are shown the domestic way: 010-1234-5678.
  const domesticPhone = (raw) => {
    let d = raw.replace(/[^0-9+]/g, "");
    if (d.startsWith("+82")) d = "0" + d.slice(3).replace(/^0/, "");
    if (!/^0\d{8,10}$/.test(d) && !/^1[5-9]\d{6}$/.test(d)) return null;
    if (/^1/.test(d)) return d.slice(0, 4) + "-" + d.slice(4);
    const head = d.startsWith("02") ? 2 : 3;
    const tail = d.length - 4;
    return [d.slice(0, head), d.slice(head, tail), d.slice(tail)].join("-");
  };
  let status = "new";
  let pendingDelete = null;

  const show = (view) => {
    // public/admin/orders.js follows the sign-in state through this event.
    document.dispatchEvent(new CustomEvent("admin:view", { detail: view }));
    for (const id of ["login", "setup", "inbox"]) $(id).hidden = id !== view;
    $("logout").hidden = view !== "inbox";
  };

  const api = async (path, options = {}) => {
    const response = await fetch(path, {
      credentials: "same-origin",
      headers: options.body ? { "content-type": "application/json" } : {},
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    let data = {};
    try {
      data = await response.json();
    } catch {}
    return { status: response.status, data };
  };

  const when = (iso) =>
    new Date(iso).toLocaleString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  function render(items) {
    const list = $("list");
    list.replaceChildren();
    $("empty").hidden = items.length > 0;
    for (const item of items) {
      const node = $("item-template").content.firstElementChild.cloneNode(true);
      node.classList.toggle("is-done", item.status === "done");
      node.querySelector(".type").textContent = types[item.type] || item.type;
      const time = node.querySelector("time");
      time.dateTime = item.created_at;
      time.textContent = when(item.created_at) + (item.language === "en" ? " · 영어" : "");
      node.querySelector(".name").textContent = item.name;
      const contacts = node.querySelector(".contacts");
      if (item.phone) {
        const a = document.createElement("a");
        const local = domesticPhone(item.phone);
        a.href = "tel:" + (local ? local.replace(/-/g, "") : item.phone.replace(/[^0-9+]/g, ""));
        a.textContent = local || item.phone;
        contacts.append(a);
      }
      if (item.email) {
        const a = document.createElement("a");
        a.href = "mailto:" + item.email;
        a.textContent = item.email;
        contacts.append(a);
      }
      node.querySelector(".text").textContent = item.message;
      const toggle = node.querySelector(".toggle");
      toggle.textContent = item.status === "done" ? "새 문의로 되돌리기" : "처리 완료";
      toggle.addEventListener("click", () =>
        change(item.id, item.status === "done" ? "new" : "done"),
      );
      const remove = node.querySelector(".remove");
      remove.addEventListener("click", () => {
        if (pendingDelete !== item.id) {
          pendingDelete = item.id;
          remove.textContent = "한 번 더 누르면 삭제";
          return;
        }
        destroy(item.id);
      });
      list.append(node);
    }
  }

  async function load() {
    const { status: code, data } = await api(
      "/api/admin/inquiries" + (status === "all" ? "" : "?status=" + status),
    );
    if (code === 401) return show("login");
    if (code === 503 && data.error === "not_configured") return show("setup");
    if (code !== 200) {
      show("inbox");
      $("inbox-message").textContent =
        data.error === "storage_unavailable"
          ? "문의 저장소가 아직 연결되지 않았습니다. 다음 배포 후 다시 확인해 주세요."
          : "문의를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.";
      return;
    }
    show("inbox");
    $("inbox-message").textContent = "";
    $("count-new").textContent = $("count-inquiries").textContent = data.counts.new;
    $("count-done").textContent = data.counts.done;
    $("retention").textContent = `문의는 접수 후 ${Math.round(data.retentionDays / 365)}년이 지나면 자동으로 삭제됩니다.`;
    pendingDelete = null;
    render(data.inquiries);
  }

  async function change(id, next) {
    const { status: code } = await api(`/api/admin/inquiries/${id}`, {
      method: "PATCH",
      body: { status: next },
    });
    if (code === 401) return show("login");
    load();
  }

  async function destroy(id) {
    const { status: code } = await api(`/api/admin/inquiries/${id}`, { method: "DELETE" });
    if (code === 401) return show("login");
    load();
  }

  for (const tab of document.querySelectorAll("[role=tab][data-status]")) {
    tab.addEventListener("click", () => {
      status = tab.dataset.status;
      for (const other of document.querySelectorAll("[role=tab][data-status]"))
        other.setAttribute("aria-selected", String(other === tab));
      load();
    });
  }

  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = $("login-message");
    message.textContent = "";
    const { status: code, data } = await api("/api/admin/session", {
      method: "POST",
      body: { password: $("password").value },
    });
    if (code === 200) {
      $("password").value = "";
      return load();
    }
    if (code === 503 && data.error === "not_configured") return show("setup");
    message.textContent =
      code === 429
        ? "로그인 시도가 너무 많습니다. 15분 뒤에 다시 시도해 주세요."
        : "비밀번호가 맞지 않습니다.";
  });

  $("logout").addEventListener("click", async () => {
    await api("/api/admin/session", { method: "DELETE" });
    show("login");
  });

  load();
}
