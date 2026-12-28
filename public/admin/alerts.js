// Turns new order and inquiry alerts on or off for this phone or computer.
{
  const button = document.getElementById("alerts");
  const testButton = document.getElementById("alerts-test");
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
    testButton.hidden = !subscription;
    button.textContent = subscription ? "이 기기의 새 주문·문의 알림 끄기" : "이 기기로 새 주문·문의 알림 받기";
  };
  const save = (method, endpoint, quiet) =>
    fetch("/api/admin/alerts", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint, quiet }),
    });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // The registered worker, once its newest version is running.
  async function worker() {
    const registration = await navigator.serviceWorker.register("/admin/sw.js");
    await registration.update().catch(() => {});
    const next = registration.installing ?? registration.waiting;
    if (next)
      await Promise.race([
        new Promise((done) => {
          const check = () => (next.state === "activated" || next.state === "redundant") && done();
          next.addEventListener("statechange", check);
          check();
        }),
        wait(5000),
      ]);
    await navigator.serviceWorker.ready;
    return registration;
  }
  async function subscribe(registration) {
    const reply = await fetch("/api/admin/alerts");
    if (!reply.ok) throw Object.assign(new Error("no key"), { name: `Server${reply.status}` });
    const { publicKey } = await reply.json();
    const text = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/"));
    const ask = () =>
      registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(text, (c) => c.charCodeAt(0)),
      });
    try {
      return await ask();
    } catch {
      // Left over from an older key, or the phone's push service was not ready:
      // clear what is there and ask once more.
      await (await registration.pushManager.getSubscription().catch(() => null))?.unsubscribe().catch(() => {});
      await wait(2000);
      return ask();
    }
  }
  async function send() {
    const response = await save("POST", subscription.endpoint);
    if (!response.ok) throw new Error("not saved");
    return response.json();
  }

  // Sends a test alert and says how far it got: to the push server, to this
  // browser, or to the screen.
  async function test(registration) {
    say("시험 알림을 보내고 있습니다.");
    let arrived;
    const arrival = new Promise((done) => (arrived = done));
    const listen = (event) => event.data === "alert-arrived" && arrived(true);
    navigator.serviceWorker.addEventListener("message", listen);
    try {
      let result = await send();
      if (!result.sent) {
        await wait(2000);
        result = await send();
      }
      // The browser's address for alerts is dead: ask for a new one.
      if (!result.sent && !result.kept) {
        await subscription.unsubscribe();
        subscription = null;
        subscription = await subscribe(registration);
        result = await send();
      }
      if (!result.sent && !result.kept) {
        await subscription.unsubscribe();
        subscription = null;
        return say("이 브라우저가 알림을 받을 준비가 되지 않아 알림을 켜지 못했습니다. 크롬을 완전히 닫았다가 열고 다시 켜 주세요.");
      }
      if (!result.sent)
        return say(`알림은 켜져 있지만 시험 알림을 보내지 못했습니다. 잠시 후 다시 보내 주세요. (오류 번호 ${result.status})`);
      say("시험 알림을 보냈습니다. 이 기기에 도착하는지 확인하고 있습니다.");
      say(
        (await Promise.race([arrival, wait(20_000)]))
          ? `시험 알림이 이 기기에 도착했습니다. 화면에 보이지 않았다면 ${/Windows/.test(navigator.userAgent) ? "윈도우 설정 → 시스템 → 알림에서 Google Chrome을" : "기기 설정에서 이 브라우저의 알림을"} 켜 주세요.`
          : "시험 알림을 보냈지만 이 브라우저에 아직 도착하지 않았습니다. 크롬을 완전히 닫았다가 열고 다시 보내 주세요.",
      );
    } finally {
      navigator.serviceWorker.removeEventListener("message", listen);
    }
  }

  async function turnOn() {
    say("알림을 켜고 있습니다.");
    if ((await Notification.requestPermission()) !== "granted")
      return say("알림이 막혀 있습니다. 이 사이트의 알림을 허용한 뒤 다시 눌러 주세요.");
    const registration = await worker();
    subscription = await subscribe(registration);
    try {
      await test(registration);
    } catch (error) {
      await subscription?.unsubscribe();
      subscription = null;
      throw error;
    }
  }
  async function turnOff() {
    await save("DELETE", subscription.endpoint);
    await subscription.unsubscribe();
    subscription = null;
    say("이 기기의 알림을 껐습니다.");
  }

  // What to do about the failures a phone can cause; the name is shown as well.
  const reasons = {
    AbortError:
      "휴대폰이나 PC가 구글 알림 서버에 연결하지 못했습니다. 와이파이를 끄거나 바꾸고, 크롬을 완전히 닫았다가 열어 다시 눌러 주세요.",
    NotAllowedError: "이 창에서는 알림을 켤 수 없습니다. 크롬 앱에서 직접 이 주소를 열고, 시크릿 창이 아닌지 확인해 주세요.",
    Server401: "로그인이 끝났습니다. 다시 로그인한 뒤 눌러 주세요.",
  };
  const onClick = (target, action, failed) =>
    target.addEventListener("click", async () => {
      button.disabled = testButton.disabled = true;
      try {
        await action();
      } catch (error) {
        console.error(error);
        say(`${reasons[error?.name] ?? failed} (${error?.name ?? "오류"})`);
      }
      button.disabled = testButton.disabled = false;
      show();
    });
  onClick(
    button,
    () => (subscription ? turnOff() : turnOn()),
    "알림 설정을 바꾸지 못했습니다. 잠시 후 다시 눌러 주세요.",
  );
  onClick(
    testButton,
    async () => test(await worker()),
    "시험 알림을 보내지 못했습니다. 잠시 후 다시 눌러 주세요.",
  );

  // The list on the server may have lost this device while it still looks on here.
  let signedIn = false;
  const keep = () => {
    if (signedIn && subscription) save("POST", subscription.endpoint, true).catch(() => {});
  };
  document.addEventListener("admin:view", (event) => {
    signedIn = event.detail === "inbox";
    keep();
  });

  if (supported)
    navigator.serviceWorker
      .getRegistration("/admin/")
      .then((registration) => registration?.pushManager.getSubscription())
      .then((found) => {
        subscription = found ?? null;
        show();
        keep();
      })
      .catch(show);
  else
    say(
      iPhone
        ? "아이폰은 사파리의 공유 버튼에서 ‘홈 화면에 추가’를 누른 뒤, 새로 생긴 아이콘으로 열면 새 주문·문의 알림을 켤 수 있습니다."
        : "이 브라우저에서는 새 주문·문의 알림을 켤 수 없습니다. 크롬으로 열어 주세요.",
    );
}
