/* Paris Cat Diary — timed conjugation listening practice */
(function () {
  "use strict";
  const synth = window.speechSynthesis;
  const supported = !!synth && typeof window.SpeechSynthesisUtterance === "function";
  const style = document.createElement("style");
  style.textContent = ".pcd-repeat{margin:16px 0;padding:16px;border:1px solid #d6d0c8;border-radius:14px;background:#faf7f2;color:#403f3c}.pcd-repeat h3{margin:0 0 10px;font:700 18px/1.3 system-ui}.pcd-repeat-controls{display:flex;flex-wrap:wrap;align-items:end;gap:10px}.pcd-repeat-controls label{display:grid;gap:4px;flex:1 1 110px;font-size:14px}.pcd-repeat select,.pcd-repeat button{font:inherit;min-height:44px;border:1px solid #c9c2bd;border-radius:9px;padding:8px 12px;background:white;color:#403f3c;max-width:100%}.pcd-repeat button{background:#e3deeb;font-weight:700;cursor:pointer}.pcd-repeat button:disabled{opacity:.5;cursor:default}.pcd-repeat button:focus-visible,.pcd-repeat select:focus-visible{outline:3px solid #80566a}.pcd-repeat .pcd-repeat-now{font-size:1.35rem;font-weight:700;min-height:2em;margin:10px 0 2px;overflow-wrap:anywhere}.pcd-repeat-status{font-size:14px;margin:4px 0}.pcd-repeat progress{width:100%;height:8px;accent-color:#80566a}.pcd-repeat small{display:block;color:#625f5b;margin-top:8px}";
  document.head.append(style);
  let active = null;
  function japanese() {
    try { return localStorage.getItem("pcd-language") === "ja"; } catch (_) { return document.documentElement.lang === "ja"; }
  }
  window.pcdMountRepeat = function (card, rows, tense) {
    const t = (en, ja) => japanese() ? ja : en;
    const make = (tag, value, cls) => {
      const el = document.createElement(tag);
      if (value) el.textContent = value;
      if (cls) el.className = cls;
      return el;
    };
    const panel = make("section", "", "pcd-repeat");
    const heading = make("h3", t("Listen & repeat", "聞いて・繰り返す"));
    const controls = make("div", "", "pcd-repeat-controls");
    function choice(label, options, initial) {
      const wrap = make("label", label), select = make("select");
      for (const [value, text] of options) select.add(new Option(text, value));
      select.value = initial;
      wrap.append(select); controls.append(wrap);
      return select;
    }
    const minutes = choice(t("Duration", "練習時間"), [1,3,5,10].map(n => [n, t(n+" min", n+"分")]), "5");
    const speed = choice(t("Speed", "再生速度"), [[1,t("Normal","通常")],[.7,t("Slow","ゆっくり")]], "1");
    const gap = choice(t("Repeat aloud", "声に出す間隔"), [[1,t("1 second","1秒")],[3,t("3 seconds","3秒")]], "3");
    const start = make("button", t("▶ Start", "▶ スタート"));
    const stop = make("button", t("■ Stop", "■ 停止"));
    start.type = stop.type = "button"; stop.disabled = true;
    controls.append(start, stop);
    const now = make("p", "", "pcd-repeat-now"); now.lang = "fr";
    const status = make("p", t("Choose a duration and start.", "時間を選んで開始しましょう。"), "pcd-repeat-status");
    status.setAttribute("role", "status");
    const progress = make("progress"); progress.max = 100; progress.value = 0; progress.setAttribute("aria-label",t("Session progress","練習の進み具合"));
    const clock = make("small"); clock.setAttribute("aria-live","off");
    const note = make("small", t("Uses your device’s French voice. Keep this page open; audio may stop in the background.", "端末のフランス語音声を使います。ページを開いたまま練習してください。バックグラウンドでは停止する場合があります。"));
    panel.append(heading, controls, now, status, progress, clock, note); card.append(panel);
    if (!supported) { start.disabled = true; status.textContent = t("Speech is unavailable on this device.", "この端末は音声読み上げに対応していません。"); return; }
    let run = 0, waiting, tick, endTimer, utterance, deadline, total, index, phrases, startedAt;
    function finish(message) {
      if (active !== finish) return;
      run++; clearTimeout(waiting); clearTimeout(endTimer); clearInterval(tick);
      active = null; synth.cancel(); utterance = null;
      start.disabled = false; stop.disabled = true; minutes.disabled = speed.disabled = gap.disabled = false;
      status.textContent = message;
    }
    const stopMessage = () => t("Practice stopped.", "練習を停止しました。");
    function updateClock() {
      const left = Math.max(0, Math.ceil((deadline-Date.now())/1000));
      progress.value = Math.min(100, 100*(Date.now()-startedAt)/total);
      clock.textContent = t("Time left: ", "残り時間：") + Math.floor(left/60)+":"+String(left%60).padStart(2,"0");
    }
    function complete() {
      finish(t("Session complete. Bien joué!", "練習終了。よくできました！"));
      progress.value = 100; clock.textContent = "0:00";
    }
    function next(id) {
      if (run !== id || active !== finish) return;
      if (!card.isConnected || !card.open) { finish(stopMessage()); return; }
      if (Date.now() >= deadline) { complete(); return; }
      const phrase = phrases[index++ % phrases.length]; now.textContent = phrase;
      const u = new SpeechSynthesisUtterance(phrase); utterance = u; u.lang = "fr-FR"; u.rate = Number(speed.value);
      const voice = synth.getVoices().find(v => v.lang.toLowerCase() === "fr-fr") || synth.getVoices().find(v => v.lang.toLowerCase().startsWith("fr"));
      if (voice) u.voice = voice;
      u.onend = () => { if (run === id && active === finish) waiting = setTimeout(() => next(id), Number(gap.value)*1000); };
      u.onerror = () => { if (run === id && active === finish) finish(t("Audio unavailable. Check your device’s French voice.", "音声を再生できません。端末のフランス語音声設定をご確認ください。")); };
      try { synth.speak(u); } catch (_) { u.onerror(); }
    }
    start.addEventListener("click", () => {
      if (active) active(stopMessage());
      synth.cancel();
      phrases = rows().map(([subject, word]) => {
        const s = subject.split(" / ")[0];
        const text = s + (/[’']$/.test(s) ? "" : " ") + word.replace(/\([es]\)/g,"");
        return tense() === "subjunctive" ? (/^[aeiouéèêëàâîïôùû]/i.test(s) ? "qu’" : "que ") + text : text;
      }).filter(Boolean);
      if (!phrases.length) { status.textContent = t("No forms to practice.","練習できる活用形がありません。"); return; }
      run++; active = finish; index = 0; total = Number(minutes.value)*60000; startedAt = Date.now(); deadline = startedAt+total;
      start.disabled = true; stop.disabled = false; minutes.disabled = speed.disabled = gap.disabled = true;
      status.textContent = t("Listen, then repeat aloud during the pause.", "音声を聞き、間隔を使って声に出してみましょう。");
      updateClock(); tick = setInterval(updateClock, 250); endTimer = setTimeout(complete, total); next(run);
    });
    stop.addEventListener("click", () => finish(stopMessage()));
    card.addEventListener("toggle", () => { if (!card.open) finish(stopMessage()); });
    card.addEventListener("change", e => { if (!panel.contains(e.target)) finish(stopMessage()); });
    card.addEventListener("click", e => { if (!panel.contains(e.target) && e.target.closest("button")) finish(stopMessage()); }, true);
  };
  document.addEventListener("input", e => { if (e.target.id === "search" && active) active(japanese() ? "練習を停止しました。" : "Practice stopped."); }, true);
  window.addEventListener("pagehide", () => { if (active) active(""); });
})();