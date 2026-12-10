const $ = (id) => document.getElementById(id);
function show(p, b) {
  document.querySelectorAll(".pg").forEach((e) => (e.hidden = e.id != p));
  document
    .querySelectorAll("nav button")
    .forEach((e) => e.classList.toggle("on", e == b));
  $("ttl").textContent = b.dataset.t;
}
function addC(v) {
  const d = document.createElement("div");
  d.className = "row";
  d.innerHTML =
    '<input placeholder="e.g. 2x + y <= 18"><button title="Remove" onclick="this.parentNode.remove()">&times;</button>';
  d.firstChild.value = v;
  $("cons").appendChild(d);
}
["2x + 3y <= 24", "6x + 3y <= 48"].forEach(addC);

/* ---- exact fractions ---- */
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const fr = (n, d = 1) => {
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(Math.abs(n), d) || 1;
  return { n: n / g, d: d / g };
};
const F = (v) => {
  let d = 1;
  while (Math.abs(v * d - Math.round(v * d)) > 1e-9 && d < 1e6) d *= 10;
  return fr(Math.round(v * d), d);
};
const add = (a, b) => fr(a.n * b.d + b.n * a.d, a.d * b.d),
  sub = (a, b) => fr(a.n * b.d - b.n * a.d, a.d * b.d),
  mul = (a, b) => fr(a.n * b.n, a.d * b.d),
  dv = (a, b) => fr(a.n * b.d, a.d * b.n);
const fv = (n, d) => `<span class="fr"><i>${n}</i><i>${d}</i></span>`;
const S = (a) => (a.d == 1 ? "" + (a.n || 0) : (a.n < 0 ? "−" : "") + fv(Math.abs(a.n), a.d)),
  V = (a) => a.n / a.d,
  Z0 = fr(0),
  O1 = fr(1);
const fmt = (n) => +n.toFixed(2) + "",
  cl = (v, a, b) => Math.min(b, Math.max(a, v));
const term = (c, v, first) => {
  if (!c) return "";
  const t = (Math.abs(c) == 1 ? "" : Math.abs(c)) + v;
  return first ? (c < 0 ? "-" : "") + t : (c < 0 ? " - " : " + ") + t;
};
const expr = (a, b) => {
  let s = term(a, "x", 1);
  if (b) s += term(b, "y", !s);
  return s || "0";
};
const SL = [];

/* ---- parsing ---- */
function pe(s) {
  s = s.toLowerCase().replace(/−/g, "-").replace(/[\s*]/g, "");
  const c = { x: 0, y: 0 };
  const rest = s.replace(/([+-]?\d*\.?\d*)([xy])/g, (m, k, v) => {
    c[v] += k === "" || k == "+" ? 1 : k == "-" ? -1 : parseFloat(k);
    return "";
  });
  if (rest || !s)
    throw 'Cannot read "' + s + '". Use only x and y, e.g. 3x + 2y';
  return c;
}
function pc(s) {
  const t = s.replace("≤", "<=").replace("=<", "<=").split("<=");
  if (t.length != 2 || t[1].trim() === "" || isNaN(t[1]))
    throw 'Write each constraint like  ax + by <= c  ("' + s + '")';
  const c = parseFloat(t[1]);
  if (c < 0) throw "Right-hand side must be 0 or more: " + s;
  const l = pe(t[0]);
  if (!l.x && !l.y) throw "No x or y in: " + s;
  return { a: l.x, b: l.y, c };
}
function solve() {
  try {
    const o = pe($("obj").value);
    if (!o.x && !o.y) throw "Enter an objective function.";
    const cs = [...document.querySelectorAll("#cons input")]
      .map((i) => i.value.trim())
      .filter(Boolean)
      .map(pc);
    if (!cs.length) throw "Add at least one constraint.";
    $("err").textContent = "";
    render(o, cs);
  } catch (e) {
    $("err").textContent = typeof e == "string" ? e : e.message;
  }
}

/* ---- graph ---- */
let G, G0, P, best, CS;
const W = 640,
  H = 440,
  COL = ["#e03131", "#2f9e44", "#1971c2", "#f08c00", "#9c36b5", "#0c8599"];
function gfx() {
  const { s, ox, oy } = G,
    X = (x) => ox + x * s,
    Y = (y) => oy - y * s,
    x0 = -ox / s,
    x1 = (W - ox) / s,
    y0 = (oy - H) / s,
    y1 = oy / s;
  const raw = 48 / s,
    p = Math.pow(10, Math.floor(Math.log10(raw))),
    st = [1, 2, 5, 10].map((m) => m * p).find((v) => v >= raw),
    dp = Math.max(0, -Math.floor(Math.log10(st) + 1e-9));
  let g = "";
  for (let k = Math.ceil(x0 / st); k * st <= x1; k++) {
    const x = X(k * st);
    g +=
      `<line x1="${x}" y1="0" x2="${x}" y2="${H}" class="gl"/>` +
      (k
        ? `<text x="${x}" y="${cl(Y(0) + 15, 12, H - 4)}" class="tk" text-anchor="middle">${(k * st).toFixed(dp)}</text>`
        : "");
  }
  for (let k = Math.ceil(y0 / st); k * st <= y1; k++) {
    const y = Y(k * st);
    g +=
      `<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="gl"/>` +
      (k
        ? `<text x="${cl(X(0) - 6, 22, W - 4)}" y="${y + 4}" class="tk" text-anchor="end">${(k * st).toFixed(dp)}</text>`
        : "");
  }
  g += `<line x1="0" y1="${Y(0)}" x2="${W}" y2="${Y(0)}" class="ax"/><line x1="${X(0)}" y1="0" x2="${X(0)}" y2="${H}" class="ax"/>`;
  g += `<polygon points="${P.map((q) => X(q.vx) + "," + Y(q.vy)).join(" ")}" class="fs"/>`;
  CS.forEach((c, i) => {
    const col = COL[i % 6],
      f = 0.25 + ((i * 0.2) % 0.55);
    let lx, ly;
    if (c.b) {
      const xa = x0 - 1,
        xb = x1 + 1;
      g += `<line x1="${X(xa)}" y1="${Y((c.c - c.a * xa) / c.b)}" x2="${X(xb)}" y2="${Y((c.c - c.a * xb) / c.b)}" stroke="${col}" stroke-width="2.5"/>`;
      lx = x0 + (x1 - x0) * f;
      ly = (c.c - c.a * lx) / c.b;
    } else {
      lx = c.c / c.a;
      g += `<line x1="${X(lx)}" y1="0" x2="${X(lx)}" y2="${H}" stroke="${col}" stroke-width="2.5"/>`;
      ly = y0 + (y1 - y0) * f;
    }
    g += `<text x="${X(lx) + 6}" y="${Y(ly) - 8}" class="lb" fill="${col}">${expr(c.a, c.b)} ≤ ${c.c}</text>`;
  });
  const pts = new Map();
  CS.forEach((c) => {
    if (c.a > 0) pts.set(fmt(c.c / c.a) + ",0", [c.c / c.a, 0, 0]);
    if (c.b > 0) pts.set("0," + fmt(c.c / c.b), [0, c.c / c.b, 0]);
  });
  P.forEach((q) =>
    pts.set(fmt(q.vx) + "," + fmt(q.vy), [q.vx, q.vy, q == best ? 2 : 1]),
  );
  pts.forEach(([x, y, t]) => {
    g += `<circle cx="${X(x)}" cy="${Y(y)}" r="${t ? 6 : 4.5}" class="pt${t}"/><text x="${X(x) + 8}" y="${Y(y) + 16}" class="pl">(${fmt(x)}, ${fmt(y)})</text>`;
  });
  return g;
}
const redraw = () => ($("gsvg").innerHTML = gfx());
function zoom(f, mx, my) {
  G.ox = mx - (mx - G.ox) * f;
  G.oy = my - (my - G.oy) * f;
  G.s *= f;
  redraw();
}
function gSetup() {
  const sv = $("gsvg"),
    k = () => W / sv.clientWidth;
  let d;
  sv.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.offsetX * k(), e.offsetY * k());
  };
  sv.onpointerdown = (e) => {
    d = [e.clientX, e.clientY];
    sv.setPointerCapture(e.pointerId);
  };
  sv.onpointermove = (e) => {
    if (d) {
      G.ox += (e.clientX - d[0]) * k();
      G.oy += (e.clientY - d[1]) * k();
      d = [e.clientX, e.clientY];
      redraw();
    }
  };
  sv.onpointerup = () => (d = 0);
  redraw();
}

/* ---- display helpers ---- */
const dec = (a) => +(a.n / a.d).toFixed(3),
  D = (a) =>
    a.d == 1 ? S(a) : `${S(a)} <small class="dec">(${dec(a)})</small>`;
const ln = (t) => `<div class="ln">${t}</div>`,
  mk = (t) => `<mark>${t}</mark>`,
  PT = (x, y) => `(${D(x)}, ${D(y)})`,
  sg = (b) => (b < 0 ? "−" : "+");
const sb = (a, b, xv, yv) =>
  `${xv === undefined ? term(a, "x", 1) || "0" : a + "(" + xv + ")"} ${sg(b)} ${yv === undefined ? (Math.abs(b) == 1 ? "" : Math.abs(b)) + "y" : Math.abs(b) + "(" + yv + ")"}`;
const E = (a, b, c) => `${expr(V(a), V(b))} = ${V(c)}`;

/* ---- solve a corner point by elimination (vertical steps) ---- */
function solvePt(q) {
  const { a1, b1, c1, a2, b2, c2, x, y } = q,
    L = [
      `<b>Equation 1:</b> ${E(a1, b1, c1)}`,
      `<b>Equation 2:</b> ${E(a2, b2, c2)}`,
    ];
  if (b1.n && b2.n) {
    let A = [a1, b1, c1],
      B = [a2, b2, c2];
    if (V(b1) != V(b2)) {
      A = A.map((v) => mul(v, b2));
      B = B.map((v) => mul(v, b1));
      L.push(
        `Multiply Equation 1 by ${S(b2)} and Equation 2 by ${S(b1)} so the y-terms match:`,
        E(...A),
        E(...B),
      );
    }
    const w = V(sub(A[0], B[0])) < 0,
      [U, W] = w ? [B, A] : [A, B],
      d = sub(U[0], W[0]),
      r = sub(U[2], W[2]);
    L.push(
      `Subtract Equation ${w ? 1 : 2} from Equation ${w ? 2 : 1} to eliminate y:`,
      `(${S(U[0])} − ${S(W[0])})x = ${S(U[2])} − ${S(W[2])}`,
      `${S(d)}x = ${S(r)}`,
      `x = ${S(r)} ÷ ${S(d)} = ${mk(D(x))}`,
    );
  } else {
    const z = b1.n ? 2 : 1,
      [a, , c] = z == 1 ? [a1, b1, c1] : [a2, b2, c2];
    L.push(
      `Equation ${z} has no y, so solve it directly:`,
      `${V(a)}x = ${V(c)}`,
      `x = ${S(c)} ÷ ${S(a)} = ${mk(D(x))}`,
    );
  }
  const i = b1.n ? 1 : 2,
    [a, b, c] = i == 1 ? [a1, b1, c1] : [a2, b2, c2],
    ax = mul(a, x);
  L.push(
    `Substitute x = ${S(x)} into Equation ${i}:`,
    `${V(a)}(${S(x)}) ${sg(V(b))} ${Math.abs(V(b))}y = ${V(c)}`,
    `${S(ax)} ${sg(V(b))} ${Math.abs(V(b))}y = ${V(c)}`,
    `${V(b)}y = ${S(c)} − ${S(ax)} = ${S(sub(c, ax))}`,
    `y = ${S(sub(c, ax))} ÷ ${S(b)} = ${mk(D(y))}`,
    `Point of intersection: ${mk(PT(x, y))}`,
  );
  return L;
}

/* ---- tableau ---- */
function tb(T, basis, cols, ec, pr, rt, k, m, nv) {
  const go = ec >= 0 && pr >= 0;
  let h = `<table class="tbl"><caption>Tableau ${k}${k == 1 ? " (Initial)" : ""}${ec < 0 ? " (Final)" : ""}</caption><tr><th>B.V</th>${cols.map((c, j) => `<th class="${j == ec ? "pc" : ""}">${c}</th>`).join("")}${go ? "<th>Ratio</th>" : ""}</tr>`;
  T.forEach((r, i) => {
    h +=
      `<tr><td class="${i == pr ? "pr prl" : ""}"><b>${basis[i]}</b></td>` +
      r
        .map((v, j) => {
          const c = [];
          if (j == ec) {
            c.push("pc");
            if (i == m) c.push("pcb");
          }
          if (i == pr) {
            c.push("pr");
            if (j == nv) c.push("pre");
          }
          return `<td class="${c.join(" ")}">${i == pr && j == ec ? `<span class="cir">${D(v)}</span>` : D(v)}</td>`;
        })
        .join("") +
      (go
        ? `<td>${rt[i] ? `${S(T[i][nv])} ÷ ${S(T[i][ec])} = ${D(dv(T[i][nv], T[i][ec]))}` : "-"}</td>`
        : "") +
      "</tr>";
  });
  return h + "</table>";
}
function et(T, N, basis, cols, ec, pr) {
  const p = T[pr][ec],
    pn = cols[ec],
    inv = dv(O1, p),
    ord = [pr, ...T.map((_, i) => i).filter((i) => i != pr)];
  let h = `<table class="et"><tr><th>Column</th>${ord.map((i) => `<th>${i == pr ? `<span class="nb">${basis[pr]} × ${fv(1, S(p))}</span> <span class="nb">= ${pn}</span>` : `<span class="nb">${basis[i]} − ${pn}(${S(T[i][ec])})</span> <span class="nb">= ${basis[i]}</span>`}</th>`).join("")}</tr>`;
  cols.forEach((c, j) => {
    h +=
      `<tr><td><b>${c}</b></td>` +
      ord
        .map((i) => {
          const r = T[i];
          return `<td><span class="nb">${i == pr ? `${S(r[j])}(${S(inv)})` : `${S(r[j])} − ${S(N[pr][j])}(${S(r[ec])})`}</span> <span class="nb">= ${D(N[i][j])}</span></td>`;
        })
        .join("") +
      "</tr>";
  });
  return h + "</table>";
}

/* ---- main ---- */
function render(o, cs) {
  CS = cs;
  const m = cs.length,
    sl = cs.map((_, i) => "s" + (i + 1)),
    oa = F(o.x),
    ob = F(o.y),
    OE = expr(o.x, o.y);
  const L = [
    ...cs.map((c) => ({ ...c })),
    { a: 1, b: 0, c: 0 },
    { a: 0, b: 1, c: 0 },
  ];
  P = [];
  L.forEach((l1, i) =>
    L.forEach((l2, j) => {
      if (j <= i) return;
      const a1 = F(l1.a),
        b1 = F(l1.b),
        c1 = F(l1.c),
        a2 = F(l2.a),
        b2 = F(l2.b),
        c2 = F(l2.c),
        Dt = sub(mul(a1, b2), mul(a2, b1));
      if (!Dt.n) return;
      const x = dv(sub(mul(c1, b2), mul(c2, b1)), Dt),
        y = dv(sub(mul(a1, c2), mul(a2, c1)), Dt),
        vx = V(x) + 0,
        vy = V(y) + 0;
      if (
        vx < -1e-9 ||
        vy < -1e-9 ||
        cs.some((c) => c.a * vx + c.b * vy > c.c + 1e-9) ||
        P.some((q) => Math.abs(q.vx - vx) < 1e-9 && Math.abs(q.vy - vy) < 1e-9)
      )
        return;
      P.push({
        a1,
        b1,
        c1,
        a2,
        b2,
        c2,
        x,
        y,
        vx,
        vy,
        z: add(mul(oa, x), mul(ob, y)),
      });
    }),
  );
  if (!P.length)
    throw "No feasible region: the constraints cannot be satisfied together.";
  const cx = P.reduce((s, q) => s + q.vx, 0) / P.length,
    cy = P.reduce((s, q) => s + q.vy, 0) / P.length;
  P.sort(
    (p, q) =>
      Math.atan2(p.vy - cy, p.vx - cx) - Math.atan2(q.vy - cy, q.vx - cx),
  );
  best = P.reduce((b, q) => (V(q.z) > V(b.z) + 1e-12 ? q : b), P[0]);
  let mx = 1,
    my = 1;
  P.forEach((q) => {
    mx = Math.max(mx, q.vx);
    my = Math.max(my, q.vy);
  });
  cs.forEach((c) => {
    if (c.a > 0) mx = Math.max(mx, c.c / c.a);
    if (c.b > 0) my = Math.max(my, c.c / c.b);
  });
  G0 = {
    s: Math.min((W - 80) / (mx * 1.15), (H - 70) / (my * 1.15)),
    ox: 50,
    oy: H - 34,
  };
  G = { ...G0 };
  /* Part A */
  const slashed = (t) => `<span class="cx">${t}</span>`;
  const fq = (n, v, r) => (n == 1 ? "" : ln(`${fv(slashed(n == -1 ? "-" : n) + v, slashed(n))} = ${fv(r, n)}`));
  const ic = (nm, lt, eq, n, v, r, res, pt, none) =>
    `<div class="ic"><div class="ih">${mk(nm + "-intercept")}</div>` +
    (n
      ? ln("Let " + lt) + ln(eq + " = " + r) + fq(n, v, r) + ln(`${v} = ${D(res)}`) + ln(`Point: ${v} = ${mk(pt)}`)
      : ln(none)) +
    "</div>";
  let h = `<div class="card"><h3>Solution Steps</h3><h4>Part A: Graphical Method</h4>
 <div class="step"><div class="ln"><b>Maximize</b> Z = ${OE}</div><div class="ln"><b>Constraint</b></div>${cs.map((c) => ln(`${expr(c.a, c.b)} ≤ ${c.c}`)).join("")}${ln("x ≥ 0, y ≥ 0")}</div>
 <h4>Solving the Constraints</h4>`;
  cs.forEach((c) => {
    const e = expr(c.a, c.b),
      xi = c.a ? dv(F(c.c), F(c.a)) : Z0,
      yi = c.b ? dv(F(c.c), F(c.b)) : Z0;
    h +=
      `<div class="sbox"><div class="ln">Given Constraint: <b>${e} ≤ ${c.c}</b></div><div class="ln">Consider the Equation: <b>${e} = ${c.c}</b></div><div class="icg">` +
      ic("x", "y = 0", sb(c.a, c.b, undefined, 0), c.a, "x", c.c, xi, PT(xi, Z0), "No x-intercept (the line is parallel to the x-axis).") +
      ic("y", "x = 0", sb(c.a, c.b, 0, undefined), c.b, "y", c.c, yi, PT(Z0, yi), "No y-intercept (the line is parallel to the y-axis).") +
      `</div><div class="ln tst">${mk("Test (0, 0):")} 0 ≤ ${c.c} is true → shaded the side containing the origin</div></div>`;
  });
  const inner = P.filter((q) => q.vx > 1e-9 && q.vy > 1e-9);
  h += "<h4>Solving the Point of Intersection</h4>";
  if (!inner.length)
    h += ln("All corner points lie on the axes, so they come straight from the intercepts above.");
  inner.forEach((q) => {
    h += `<div class="sbox"><div class="ln hd">Intersection of ${E(q.a1, q.b1, q.c1)} and ${E(q.a2, q.b2, q.c2)}</div>${solvePt(q).map(ln).join("")}</div>`;
  });
  h += `<h4>Graph</h4><svg id="gsvg" viewBox="0 0 ${W} ${H}"></svg>
 <div class="zb"><button onclick="zoom(1.3,${W / 2},${H / 2})">+</button><button onclick="zoom(1/1.3,${W / 2},${H / 2})">−</button><button onclick="G={...G0};redraw()">Reset</button>
 <small> Scroll or use + / − to zoom; drag to move. Shaded = feasible region, red = optimal point.</small></div>`;
  const fo = `f(x, y) = ${OE}`;
  h +=
    `<h4>Corner Principle: Evaluate Z = ${OE}</h4><table class="vt"><tr><th>Vertex (x, y)</th><th>${fo}</th></tr>` +
    P.map(
      (q, i) =>
        `<tr class="${q == best ? "best" : ""}"><td>${String.fromCharCode(65 + i)}. ${PT(q.x, q.y)}${q == best ? '<span class="badge">MAX</span>' : ""}</td><td>${ln(`f(${S(q.x)}, ${S(q.y)}) = ${o.x}(${S(q.x)}) ${sg(o.y)} ${Math.abs(o.y)}(${S(q.y)}) = ${mk(D(q.z))}`)}</td></tr>`,
    ).join("") +
    `</table><div class="ans">Maximum Z = ${D(best.z)} at (x, y) = ${PT(best.x, best.y)}</div></div>`;
  /* Part B */
  h += `<div class="card"><h4>Part B: Simplex Method</h4><h3>Step 1: Convert to Standard Form</h3><div class="step"><div class="ln hd">Objective function</div>${ln(`Z = ${OE} → ${mk(`Z${term(-o.x, "x", 0)}${term(-o.y, "y", 0)} = 0`)}`)}</div>
 <div class="step"><div class="ln hd">Constraints</div>${cs.map((c, i) => ln(`${expr(c.a, c.b)} ≤ ${c.c} → ${mk(`${expr(c.a, c.b)} + ${sl[i]} = ${c.c}`)}`)).join("")}${ln(`x, y ≥ 0 → ${mk(`x, y ≥ 0, ${sl.join(", ")} ≥ 0`)}`)}</div></div>
 <div class="card"><h3>Step 2: Tableaus</h3>`;
  const cols = ["x", "y", ...sl, "RHS"],
    nv = m + 2;
  let T = cs.map((c, i) => [
    F(c.a),
    F(c.b),
    ...cs.map((_, j) => (j == i ? O1 : Z0)),
    F(c.c),
  ]);
  T.push([fr(-oa.n, oa.d), fr(-ob.n, ob.d), ...cs.map(() => Z0), Z0]);
  const basis = [...sl, "Z"];
  let k = 1,
    unb = 0;
  for (; ;) {
    const z = T[m];
    let ec = -1,
      mn = 0;
    for (let j = 0; j < nv; j++)
      if (V(z[j]) < mn) {
        mn = V(z[j]);
        ec = j;
      }
    let pr = -1,
      rt = [],
      bst = 1e18;
    if (ec >= 0)
      for (let i = 0; i < m; i++)
        if (V(T[i][ec]) > 0) {
          rt[i] = 1;
          const r = V(dv(T[i][nv], T[i][ec]));
          if (r < bst) {
            bst = r;
            pr = i;
          }
        }
    h += tb(T, basis, cols, ec, pr, rt, k, m, nv);
    if (ec < 0) {
      h +=
        '<div class="step">No negative values in the Z row, so this is the final tableau.</div>';
      break;
    }
    if (pr < 0) {
      unb = 1;
      h += `<div class="step"><b>Unbounded:</b> no positive entry in column ${cols[ec]}, so Z can increase without limit.</div>`;
      break;
    }
    h += `<div class="pinfo"><div><b>Pivot column</b><br>${cols[ec]} (${D(z[ec])})</div><div><b>Pivot row</b><br>${basis[pr]}</div><div><b>Pivot element</b><br>${D(T[pr][ec])}</div><div><b>Pivotal elimination</b><br>Pivot (k): ${D(T[pr][ec])}<br>${fv(1, "k")} = ${fv(1, S(T[pr][ec]))}${T[pr][ec].d == 1 && T[pr][ec].n > 1 ? "" : ` = ${S(dv(O1, T[pr][ec]))}`}</div></div>`;
    const p = T[pr][ec],
      N = T.map((r) => r.slice());
    N[pr] = T[pr].map((v) => dv(v, p));
    T.forEach((r, i) => {
      if (i != pr) {
        const f = r[ec];
        N[i] = r.map((v, j) => sub(v, mul(f, N[pr][j])));
      }
    });
    h += "<h4>Pivotal Elimination Steps</h4>" + et(T, N, basis, cols, ec, pr);
    basis[pr] = cols[ec];
    const ord = [pr, ...T.map((_, i) => i).filter((i) => i != pr)];
    T = ord.map((i) => N[i]);
    basis.splice(0, basis.length, ...ord.map((i) => basis[i]));
    k++;
  }
  h += "</div>";
  /* Verification */
  if (!unb) {
    const val = (n) => {
      const i = basis.indexOf(n);
      return i < 0 ? Z0 : T[i][nv];
    },
      x = val("x"),
      y = val("y"),
      Zv = T[m][nv],
      tag = (ok) =>
        `<span class="ok ${ok ? "" : "bad"}">${ok ? "✓ True" : "✗ False"}</span>`;
    h += `<div class="card"><h3>Solution Verification</h3><h4>Variables</h4><div class="vars"><div>x = ${D(x)}</div><div>y = ${D(y)}</div></div><h4>Optimal Z</h4><div class="zbig">${D(Zv)}</div><h4>Checking</h4>`;
    cs.forEach((c, i) => {
      const l = add(mul(F(c.a), x), mul(F(c.b), y)),
        eqv = Math.abs(V(l) - c.c) < 1e-9,
        e = expr(c.a, c.b);
      h += `<div class="step"><div class="ln hd">Check ${i + 1}: ${e} ≤ ${c.c} → ${e} = ${c.c}</div>${ln(`${c.a}(${S(x)}) ${sg(c.b)} ${Math.abs(c.b)}(${S(y)})`)}${ln(`= ${D(mul(F(c.a), x))} ${sg(c.b)} ${D(mul(F(Math.abs(c.b)), y))}`)}${ln(mk(`${D(l)} ${eqv ? "=" : "≤"} ${c.c}`))}${tag(V(l) <= c.c + 1e-9)}</div>`;
    });
    const zc = add(mul(oa, x), mul(ob, y));
    h += `<div class="step"><div class="ln hd">Check ${m + 1}: Z = ${OE}</div>${ln(`Z = ${o.x}(${S(x)}) ${sg(o.y)} ${Math.abs(o.y)}(${S(y)})`)}${ln(`Z = ${D(mul(oa, x))} ${sg(o.y)} ${D(mul(F(Math.abs(o.y)), y))}`)}${ln(mk(`Z = ${D(zc)}`))}${tag(zc.n == Zv.n && zc.d == Zv.d)}<div class="ln hd" style="margin-top:14px">Compare the two answers</div><div class="pinfo"><div><b>Corner Principle (Part A)</b><br>${mk("Z = " + D(best.z))}<br>at ${PT(best.x, best.y)}</div><div><b>Optimal Z (Part B, simplex)</b><br>${mk("Z = " + D(Zv))}<br>at ${PT(x, y)}</div></div><span class="ok ${best.z.n == Zv.n && best.z.d == Zv.d ? "" : "bad"}">${best.z.n == Zv.n && best.z.d == Zv.d ? "✓ Both answers are the same" : "✗ The answers differ"}</span></div>
  <div class="ans">Optimal Solution: x = ${D(x)}, y = ${D(y)}, Z = ${D(Zv)}</div></div>`;
  }
  $("out").innerHTML = h;
  gSetup();
  $("out").scrollIntoView({ behavior: "smooth" });
}

/* ---- dark mode ---- */
function toggleTheme() {
  const t = document.documentElement.dataset.theme == "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("theme", t);
  } catch (e) { }
}
(() => {
  let t;
  try {
    t = localStorage.getItem("theme");
  } catch (e) { }
  document.documentElement.dataset.theme =
    t ||
    (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light");
})();
