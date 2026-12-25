// Turns new order and inquiry alerts on or off for this phone or computer.
{
  const button = document.getElementById("alerts");
  const note = document.getElementById("alerts-note");
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const iPhone = /iPhone|iPad/.test(navigator.userAgent);
  let subscription = null;

  const say = (text) => {
    note.textContent = text;
    note.hidden = !text;
  };
  const show = () => {
    button.hidden = false;
    button.textContent = subscription ? "이 기기의 새 주문·문의 알림 끄기" : "이 기기로 새 주문·문의 알림 받기";
  };
  const save = (method, endpoint) =>
    fetch("/api/admin/alerts", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint }),
    });

  async function turnOn() {
    if ((await Notification.requestPermission()) !== "granted")
      return say("알림이 막혀 있습니다. 이 사이트의 알림을 허용한 뒤 다시 눌러 주세요.");
    const registration = await navigator.serviceWorker.register("/admin/sw.js");
    await navigator.serviceWorker.ready;
    const { publicKey } = await (await fetch("/api/admin/alerts")).json();
    const text = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/"));
    const made = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: Uint8Array.from(text, (c) => c.charCodeAt(0)),
    });
    const response = await save("POST", made.endpoint);
    if (!response.ok) {
      await made.unsubscribe();
      throw new Error("not saved");
    }
    subscription = made;
    say(
      (await response.json()).sent
        ? "알림을 켰습니다. 방금 보낸 시험 알림이 왔는지 확인해 주세요."
        : "알림을 켰지만 시험 알림을 보내지 못했습니다. 껐다가 다시 켜 주세요.",
    );
  }
  async function turnOff() {
    await save("DELETE", subscription.endpoint);
    await subscription.unsubscribe();
    subscription = null;
    say("이 기기의 알림을 껐습니다.");
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await (subscription ? turnOff() : turnOn());
    } catch {
      say("알림 설정을 바꾸지 못했습니다. 잠시 후 다시 눌러 주세요.");
    }
    button.disabled = false;
    show();
  });

  if (supported)
    navigator.serviceWorker
      .getRegistration("/admin/")
      .then((registration) => registration?.pushManager.getSubscription())
      .then((found) => {
        subscription = found ?? null;
        show();
      })
      .catch(show);
  else
    say(
      iPhone
        ? "아이폰은 사파리의 공유 버튼에서 ‘홈 화면에 추가’를 누른 뒤, 새로 생긴 아이콘으로 열면 새 주문·문의 알림을 켤 수 있습니다."
        : "이 브라우저에서는 새 주문·문의 알림을 켤 수 없습니다. 크롬으로 열어 주세요.",
    );
}
