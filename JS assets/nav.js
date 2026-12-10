/* NAVIGATION SETTINGS (desktop): choose left / top / right / bottom and resize it.
   Load in <head> so the saved layout is applied before the page paints. */
(() => {
  const KEY = "navPrefs", POS = ["left", "top", "right", "bottom"], root = document.documentElement;
  let st = { pos: "left", scale: 1 }, ui = null;
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { }
  if (!POS.includes(st.pos)) st.pos = "left";
  st.scale = Math.min(1.5, Math.max(0.6, +st.scale || 1));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
  const apply = () => {
    root.dataset.nav = st.pos;
    root.style.setProperty("--ns", st.scale);
    if (!ui) return;
    ui.pos.forEach((b) => b.setAttribute("aria-pressed", b.dataset.p == st.pos));
    ui.range.value = Math.round(st.scale * 100);
    ui.out.textContent = Math.round(st.scale * 100) + "%";
  };
  const setScale = (s) => { st.scale = Math.round(Math.min(1.5, Math.max(0.6, s)) * 20) / 20; apply(); };
  apply();

  document.addEventListener("DOMContentLoaded", () => {
    const nav = document.querySelector("nav"), links = nav.querySelector(".links");

    // settings button (sits next to Dark / Light)
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "navset"; btn.innerHTML = "&#9881; Layout";
    btn.setAttribute("aria-label", "Navigation position and size");
    links.insertBefore(btn, links.querySelector(".theme"));

    // settings panel
    const panel = document.createElement("div");
    panel.className = "navpanel"; panel.hidden = true;
    panel.innerHTML = `<h4>Navigation</h4><span class="np-l">Position</span>
      <div class="np-pos">${POS.map((p) => `<button type="button" data-p="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`).join("")}</div>
      <label class="np-l" for="nsz">Size <b id="nszv"></b></label>
      <input type="range" id="nsz" min="60" max="150" step="5">
      <button type="button" class="ghost" id="nrst">Reset</button>`;
    document.body.append(panel);
    ui = { pos: [...panel.querySelectorAll("[data-p]")], range: panel.querySelector("#nsz"), out: panel.querySelector("#nszv") };
    ui.pos.forEach((b) => (b.onclick = () => { st.pos = b.dataset.p; apply(); save(); }));
    ui.range.oninput = () => setScale(ui.range.value / 100);
    ui.range.onchange = save;
    panel.querySelector("#nrst").onclick = () => { st = { pos: "left", scale: 1 }; apply(); save(); };
    btn.onclick = () => { panel.hidden = !panel.hidden; };
    document.addEventListener("click", (e) => { if (!panel.hidden && !e.target.closest(".navpanel, .navset")) panel.hidden = true; });
    document.addEventListener("keydown", (e) => { if (e.key == "Escape") panel.hidden = true; });

    // drag the edge of the nav to resize it
    const grip = document.createElement("div");
    grip.className = "navgrip"; grip.title = "Drag to resize";
    nav.append(grip);
    grip.addEventListener("pointerdown", (e) => { grip.setPointerCapture(e.pointerId); grip.classList.add("on"); document.body.style.userSelect = "none"; });
    grip.addEventListener("pointermove", (e) => {
      if (!grip.hasPointerCapture(e.pointerId)) return;
      const px = { left: e.clientX, right: innerWidth - e.clientX, top: e.clientY, bottom: innerHeight - e.clientY }[st.pos];
      setScale(px / (st.pos == "left" || st.pos == "right" ? 220 : 64));
    });
    const end = () => { grip.classList.remove("on"); document.body.style.userSelect = ""; save(); };
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
    apply();
  });
})();
