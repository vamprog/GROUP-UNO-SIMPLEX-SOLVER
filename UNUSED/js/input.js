/* INPUT + GENERAL SOLVER. Load AFTER solver.js (replaces addC() and solve()).
   - "Variables Format" option: ax + by   OR   ax₁ + bx₂ + cx₃
   - tap ≤ / ≥ on each constraint
   - xy + Maximize + all ≤  -> old solver.js (graph + simplex)
   - everything else (subscripts, Minimize, ≥) -> Part A (corner points) + Part B (simplex / dual) below */
(() => {
  const SUB = "₀₁₂₃₄₅₆₇₈₉";
  const toSub = (d) => [...String(d)].map((c) => SUB[c]).join("");
  const unsub = (s) => s.replace(/[₀-₉]/g, (d) => SUB.indexOf(d));
  const liveSub = (s) => s.replace(/([a-z])([₀-₉]*)(\d+)/gi, (m, l, a, b) => l + a + toSub(b));
  const num = (v) => String(Math.round(v * 1e4) / 1e4 + 0);
  const fmt = () => $("vf").value;
  const fix = (s) => (fmt() == "sub" ? liveSub(s) : s);
  const names = (n) => (fmt() == "xy" ? ["x", "y"] : Array.from({ length: n }, (_, i) => "x" + toSub(i + 1)));
  const E = {
    xy: { o: "1.5x + 1.2y", c: "2x + 3y", err: "Use only x and y, e.g. 1.5x + 1.2y" },
    sub: { o: "1.5x₁ + 1.2x₂ + 0.8x₃", c: "2x₁ + 3x₂ + x₃", err: "Use x₁, x₂, x₃ … (type x1, x2, x3), e.g. 1.5x₁ + 1.2x₂ + 0.8x₃" },
  };

  /* ---------- parsing (strict: only the chosen format is accepted) ---------- */
  function parseExpr(raw) {
    const s = unsub(raw.toLowerCase().replace(/−/g, "-")).replace(/[\s*]/g, ""), co = {}, f = fmt();
    if (!s) throw "An expression is empty.";
    const rest = s.replace(/([+-]?)(\d*\.?\d*)([a-z])(\d*)/g, (m, sg, k, l, d) => {
      const c = k === "" ? 1 : parseFloat(k), i = f == "xy" ? d === "" && "xy".indexOf(l) + 1 : l == "x" && d !== "" && +d;
      if (isNaN(c) || !i) throw E[f].err;
      co[i] = (co[i] || 0) + (sg == "-" ? -c : c);
      return "";
    });
    if (rest) throw E[f].err;
    return co;
  }
  function readModel() {
    const oc = parseExpr($("obj").value.trim());
    const rows = [...document.querySelectorAll("#cons .row")]
      .map((r) => ({ e: r.querySelector(".ce").value.trim(), op: r.querySelector(".op").value, r: r.querySelector(".cr").value.trim().replace(/−/g, "-") }))
      .filter((x) => x.e || x.r);
    if (!rows.length) throw "Add at least one constraint.";
    const cs = rows.map((x, i) => {
      if (!x.e) throw "Constraint " + (i + 1) + ": enter the left side.";
      if (x.r === "" || isNaN(x.r)) throw "Constraint " + (i + 1) + ": enter a number on the right side.";
      return { co: parseExpr(x.e), op: x.op, rhs: parseFloat(x.r) };
    });
    const n = fmt() == "xy" ? 2 : Math.max(...[oc, ...cs.map((c) => c.co)].flatMap((o) => Object.keys(o).map(Number)));
    const vec = (co) => Array.from({ length: n }, (_, i) => co[i + 1] || 0);
    return { type: $("ot").value, n, obj: vec(oc), cons: cs.map((c) => ({ a: vec(c.co), op: c.op, rhs: c.rhs })) };
  }
  const fmtExpr = (a, nm) => {
    let s = "";
    a.forEach((v, i) => {
      if (!v) return;
      const t = (Math.abs(v) === 1 ? "" : num(Math.abs(v))) + nm[i];
      s += s ? (v < 0 ? " − " : " + ") + t : (v < 0 ? "−" : "") + t;
    });
    return s || "0";
  };

  /*CORE*/
  const combos = (n, k, s = 0, cur = [], out = []) => {
    if (cur.length == k) return out.push(cur.slice()), out;
    for (let i = s; i < n; i++) { cur.push(i); combos(n, k, i + 1, cur, out); cur.pop(); }
    return out;
  };
  function gauss(A, b) {
    const n = A.length, M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
      if (Math.abs(M[p][c]) < 1e-9) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let i = 0; i < n; i++) if (i != c) { const f = M[i][c] / M[c][c]; M[i] = M[i].map((v, j) => v - f * M[c][j]); }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function vertices(m) {
    const { n, cons } = m, I = (i) => Array.from({ length: n }, (_, j) => +(i == j));
    const L = [...cons.map((c) => ({ a: c.a, r: c.rhs })), ...Array.from({ length: n }, (_, i) => ({ a: I(i), r: 0 }))];
    const seen = new Map();
    combos(L.length, n).forEach((ix) => {
      const x = gauss(ix.map((i) => L[i].a), ix.map((i) => L[i].r));
      if (!x || x.some((v) => v < -1e-7)) return;
      const ok = cons.every((c) => { const v = c.a.reduce((s, a, i) => s + a * x[i], 0); return c.op == "<=" ? v <= c.rhs + 1e-7 : v >= c.rhs - 1e-7; });
      if (ok) { const k = x.map(num).join(","); if (!seen.has(k)) seen.set(k, { x: x.map((v) => (Math.abs(v) < 1e-9 ? 0 : v)), ix }); }
    });
    return [...seen.values()].map(({ x, ix }) => ({ x, ix, z: m.obj.reduce((s, c, i) => s + c * x[i], 0) }));
  }
  /* maximize c·x, A x <= b (b >= 0), exact fractions (F, add, sub, mul, dv, V, Z0, O1 from solver.js) */
  function simplex(c, A, b, vn, sn, tab, elim) {
    const m = A.length, n = c.length, cols = [...vn, ...sn, "RHS"], basis = sn.slice();
    const T = A.map((r, i) => [...r.map(F), ...sn.map((_, j) => (i == j ? O1 : Z0)), F(b[i])]);
    T.push([...c.map((v) => F(-v)), ...sn.map(() => Z0), Z0]);
    let h = "", k = 0;
    for (;;) {
      let pc = -1, pr = -1, mn = 0, bt = null;
      for (let j = 0; j < n + m; j++) if (T[m][j].n < 0 && V(T[m][j]) < mn) { mn = V(T[m][j]); pc = j; }
      if (pc >= 0) for (let i = 0; i < m; i++) if (T[i][pc].n > 0) { const r = V(dv(T[i][n + m], T[i][pc])); if (bt === null || r < bt) { bt = r; pr = i; } }
      h += tab(T, basis, cols, pc, pr, ++k);
      if (pc < 0) break;
      if (pr < 0) return { h: h + '<div class="ln">The objective is unbounded: no leaving row.</div>' };
      const p = T[pr][pc], N = T.map((r) => r.slice());
      N[pr] = T[pr].map((v) => dv(v, p));
      T.forEach((r, i) => { if (i != pr) N[i] = r.map((v, j) => sub(v, mul(r[pc], N[pr][j]))); });
      h += elim(T, N, basis, cols, pc, pr);
      N.forEach((r, i) => (T[i] = r));
      basis[pr] = cols[pc];
    }
    return { h, T, basis, cols, z: T[m][n + m] };
  }
  /*END*/

  /* same look as solver.js tb() and et(): fractions come with their decimal */
  const tab = (T, basis, cols, pc, pr, k) => {
    const m = T.length - 1, nv = cols.length - 1, go = pc >= 0 && pr >= 0;
    let h = `<div class="ln hd" style="margin-top:12px">${pc < 0 ? "No negative in the Z row, so this is optimal" : "Pivot column " + cols[pc] + (pr >= 0 ? ", pivot row " + basis[pr] : "")}</div>
      <div style="overflow-x:auto"><table class="tbl"><caption>Tableau ${k}${k == 1 ? " (Initial)" : ""}${pc < 0 ? " (Final)" : ""}</caption><tr><th>B.V</th>${cols.map((c, j) => `<th class="${j == pc ? "pc" : ""}">${c}</th>`).join("")}${go ? "<th>Ratio</th>" : ""}</tr>`;
    T.forEach((r, i) => {
      h += `<tr><td class="${i == pr ? "pr prl" : ""}"><b>${i < m ? basis[i] : "Z"}</b></td>` +
        r.map((v, j) => {
          const c = [];
          if (j == pc) { c.push("pc"); if (i == m) c.push("pcb"); }
          if (i == pr) { c.push("pr"); if (j == nv) c.push("pre"); }
          return `<td class="${c.join(" ")}">${i == pr && j == pc ? `<span class="cir">${D(v)}</span>` : D(v)}</td>`;
        }).join("") +
        (go ? `<td>${i < m && r[pc].n > 0 ? `${S(r[nv])} ÷ ${S(r[pc])} = ${D(dv(r[nv], r[pc]))}` : "-"}</td>` : "") + "</tr>";
    });
    return h + "</table></div>";
  };

  /* Pivotal Elimination table (same as solver.js et()) */
  const elim = (T, N, basis, cols, pc, pr) => {
    const m = T.length - 1, pn = cols[pc], p = T[pr][pc], inv = dv(O1, p), nmr = (i) => (i < m ? basis[i] : "Z");
    const ord = [pr, ...T.map((_, i) => i).filter((i) => i != pr)];
    const f = (a, b) => `<span class="nb">${a}</span> <span class="nb">= ${b}</span>`;
    let h = `<h4>Pivotal Elimination Steps</h4><div style="overflow-x:auto"><table class="et"><tr><th>Column</th>${ord.map((i) => `<th>${i == pr ? f(`${nmr(pr)} × ${fv(1, S(p))}`, pn) : f(`${nmr(i)} − ${pn}(${S(T[i][pc])})`, nmr(i))}</th>`).join("")}</tr>`;
    cols.forEach((c, j) => {
      h += `<tr><td>${c}</td>${ord.map((i) => `<td>${i == pr ? f(`${S(T[pr][j])}(${S(inv)})`, D(N[pr][j])) : f(`${S(T[i][j])} − ${S(N[pr][j])}(${S(T[i][pc])})`, D(N[i][j]))}</td>`).join("")}</tr>`;
    });
    return h + "</table></div>";
  };

  /* ---- Part A steps, written like solver.js (exact fractions: F, add, sub, mul, dv, S, D, V, mk, ln come from solver.js) ---- */
  const PT3 = (X) => `(${X.map(D).join(", ")})`;
  const P = (a) => (V(a) < 0 ? `(${D(a)})` : D(a));
  const lin = (L) => {   /* items: [coef, text, showOne] */
    let s = "";
    L.forEach(([c, t, so]) => {
      if (!c) return;
      s += s ? (c < 0 ? " − " : " + ") : c < 0 ? "−" : "";
      s += (so || Math.abs(c) != 1 ? num(Math.abs(c)) : "") + t;
    });
    return s || "0";
  };
  const eqS = (c, un, r) => `${lin(c.map((a, i) => [V(a), un[i]]))} = ${num(V(r))}`;
  const scale = (q, f) => ({ id: q.id, c: q.c.map((v) => mul(v, f)), r: mul(q.r, f) });

  /* solve a system by elimination, one unknown at a time (vertical steps). eqs: [{id, c:[fractions], r}] */
  function solveSys(eqs, un, L, cnt) {
    const k = un.length;
    if (k == 1) {
      const q = eqs[0], x = dv(q.r, q.c[0]);
      L.push(`<b>Equation ${q.id}</b> has only ${un[0]}, so solve it directly:`, eqS(q.c, un, q.r), `${un[0]} = ${D(q.r)} ÷ ${P(q.c[0])} = ${mk(D(x))}`);
      return [x];
    }
    const t = k - 1, p = eqs.find((q) => q.c[t].n), ne = [];
    eqs.filter((q) => q !== p).forEach((q) => {
      if (!q.c[t].n) {
        L.push(`Equation ${q.id} has no ${un[t]}, so keep it as it is.`);
        ne.push({ id: q.id, c: q.c.slice(0, t), r: q.r });
        return;
      }
      let A = p, B = q;
      if (V(p.c[t]) != V(q.c[t])) {
        A = scale(p, q.c[t]); B = scale(q, p.c[t]);
        L.push(`Multiply Equation ${p.id} by ${P(q.c[t])} and Equation ${q.id} by ${P(p.c[t])} so the ${un[t]}-terms match:`, eqS(A.c, un, A.r), eqS(B.c, un, B.r));
      } else L.push(`The ${un[t]}-terms of Equation ${p.id} and Equation ${q.id} already match.`);
      const id = cnt.n++, d = A.c.map((v, i) => sub(v, B.c[i])).slice(0, t), r = sub(A.r, B.r);
      const sh = A.c.slice(0, t).map((v, i) => (v.n || B.c[i].n ? `(${D(v)} − ${P(B.c[i])})${un[i]}` : "")).filter(Boolean).join(" + ") || "0";
      L.push(`Subtract Equation ${q.id} from Equation ${p.id} to eliminate ${un[t]}:`, `${sh} = ${D(A.r)} − ${P(B.r)}`, `<b>Equation ${id}:</b> ${eqS(d, un.slice(0, t), r)}`);
      ne.push({ id, c: d, r });
    });
    const sol = solveSys(ne, un.slice(0, t), L, cnt);
    const sum = sol.reduce((s, v, i) => add(s, mul(p.c[i], v)), Z0), rem = sub(p.r, sum), res = dv(rem, p.c[t]);
    L.push(
      `Substitute ${sol.map((v, i) => `${un[i]} = ${D(v)}`).join(", ")} into Equation ${p.id}:`,
      `${lin([...sol.map((v, i) => [V(p.c[i]), `(${D(v)})`, 1]), [V(p.c[t]), un[t]]])} = ${num(V(p.r))}`,
      `${lin([[V(p.c[t]), un[t]]])} = ${D(p.r)} − ${P(sum)} = ${D(rem)}`,
      `${un[t]} = ${D(rem)} ÷ ${P(p.c[t])} = ${mk(D(res))}`,
    );
    return [...sol, res];
  }
  /* corner point as exact fractions + the lines that solved it */
  function cornerPt(m, v, nm, L) {
    const mc = m.cons.length, cp = v.ix.filter((i) => i < mc), zr = v.ix.filter((i) => i >= mc).map((i) => i - mc);
    const un = nm.map((_, j) => j).filter((j) => !zr.includes(j)), un_n = un.map((j) => nm[j]);
    if (!cp.length) return { X: nm.map(() => Z0), cp, zr };
    const eqs = cp.map((i, e) => ({ id: e + 1, c: un.map((j) => F(m.cons[i].a[j])), r: F(m.cons[i].rhs) }));
    if (L && zr.length) L.push(`Substitute ${zr.map((j) => nm[j] + " = 0").join(", ")} into the equations:`, ...eqs.map((q) => `<b>Equation ${q.id}:</b> ${eqS(q.c, un_n, q.r)}`));
    const sol = solveSys(eqs, un_n, L || [], { n: eqs.length + 1 });
    return { X: nm.map((_, j) => (un.includes(j) ? sol[un.indexOf(j)] : Z0)), cp, zr };
  }
  const consBoxes = (m, nm) => m.cons.map((c) => {
    const ok = c.op == "<=" ? 0 <= c.rhs : 0 >= c.rhs, sy = c.op == "<=" ? "≤" : "≥", lhs = eqS(c.a.map(F), nm, F(c.rhs)).split(" = ")[0];
    const ics = nm.map((v, j) => {
      const a = F(c.a[j]), oth = nm.filter((_, i) => i != j);
      if (!a.n) return `<div class="ic"><div class="ih">${mk(v + "-intercept")}</div>${ln(`No ${v}-intercept (the plane is parallel to the ${v}-axis).`)}</div>`;
      const x = dv(F(c.rhs), a), pt = nm.map((_, i) => (i == j ? x : Z0));
      return `<div class="ic"><div class="ih">${mk(v + "-intercept")}</div>${ln("Let " + oth.map((o) => o + " = 0").join(", "))}${ln(lin(c.a.map((q, i) => (i == j ? [q, v] : [q, "(0)", 1]))) + " = " + num(c.rhs))}${a.n == 1 && a.d == 1 ? "" : ln(`${v} = ${D(F(c.rhs))} ÷ ${P(a)}`)}${ln(`${v} = ${D(x)}`)}${ln(`Point: ${v} = ${mk(PT3(pt))}`)}</div>`;
    }).join("");
    return `<div class="sbox"><div class="ln">Given Constraint: <b>${lhs} ${sy} ${num(c.rhs)}</b></div><div class="ln">Consider the Equation: <b>${lhs} = ${num(c.rhs)}</b></div><div class="icg ${nm.length == 2 ? "" : "nn"}">${ics}</div><div class="ln tst">${mk("Test (" + nm.map(() => 0).join(", ") + "):")} 0 ${sy} ${num(c.rhs)} is ${ok ? "true" : "false"} → shaded the side ${ok ? "containing" : "away from"} the origin</div></div>`;
  });
  const interBoxes = (m, VT, nm) => VT.map((v) => {
    const L = [], r = cornerPt(m, v, nm, L);
    if (r.cp.length < 2) return "";
    const eq = (i) => eqS(m.cons[i].a.map(F), nm, F(m.cons[i].rhs));
    return `<div class="sbox"><div class="ln hd">Intersection of ${[...r.cp.map(eq), ...r.zr.map((j) => nm[j] + " = 0")].join(" and ")}</div>${r.cp.map((i, e) => ln(`<b>Equation ${e + 1}:</b> ${eq(i)}`)).join("")}${L.map(ln).join("")}${ln(`Point of intersection: ${mk(PT3(r.X))}`)}</div>`;
  }).join("");

  /* 3D graph: colored constraint planes, tick numbers, drag to rotate, wheel / pinch / buttons to zoom */
  const COL3 = ["#e03131", "#2f9e44", "#1971c2", "#f08c00", "#9c36b5", "#0c8599"];
  function plot3(cv, m, VT, best, nm) {
    const L = Math.max(...VT.flatMap((v) => v.x)) * 1.5 || 1, E3 = (i) => [0, 1, 2].map((j) => +(i == j)), mc = m.cons.length;
    const box = [0, 1, 2].map((i) => ({ a: E3(i), op: "<=", rhs: L }));
    const CV = vertices({ n: 3, obj: m.obj, cons: [...m.cons, ...box] }).map((v) => v.x);
    const planes = [...m.cons.map((c) => ({ a: c.a, r: c.rhs, cap: 0 })), ...[0, 1, 2].map((i) => ({ a: E3(i), r: 0, cap: 0 })), ...box.map((b) => ({ a: b.a, r: L, cap: 1 }))];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const faces = planes.map((P, pi) => {
      const pts = CV.filter((x) => Math.abs(dot(P.a, x) - P.r) < 1e-6 * (1 + Math.abs(P.r)));
      if (pts.length < 3) return null;
      const c = [0, 1, 2].map((k) => pts.reduce((s2, p) => s2 + p[k], 0) / pts.length);
      const k = [0, 1, 2].sort((i, j) => Math.abs(P.a[i]) - Math.abs(P.a[j]))[0], u = cr(P.a, E3(k)), w = cr(P.a, u);
      const ang = (p) => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return Math.atan2(dot(d, w), dot(d, u)); };
      return { pts: pts.sort((p, q) => ang(p) - ang(q)), cap: P.cap, ci: pi < mc ? pi : -1 };
    }).filter(Boolean);
    const raw = L / 4, p10 = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 5, 10].map((q) => q * p10).find((v) => v >= raw), dp = Math.max(0, -Math.floor(Math.log10(st) + 1e-9));
    let yaw = -0.7, pit = 0.45, zm = 1, W = 0, H = 0;
    const ctx = cv.getContext("2d"), cl = (v, a, b) => Math.min(b, Math.max(a, v));
    const proj = (p) => {
      const a = (p[0] - L / 2) / L, b = (p[1] - L / 2) / L, c = (p[2] - L / 2) / L, S3 = Math.min(W, H) * 0.5 * zm;
      const x1 = a * Math.cos(yaw) - b * Math.sin(yaw), y1 = a * Math.sin(yaw) + b * Math.cos(yaw);
      return [W / 2 + x1 * S3, H / 2 - (c * Math.cos(pit) + y1 * Math.sin(pit)) * S3, y1 * Math.cos(pit) - c * Math.sin(pit)];
    };
    function draw() {
      const dpr = window.devicePixelRatio || 1;
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cs = getComputedStyle(cv), pri = cs.getPropertyValue("--pri").trim() || "#0b7a45", tx = cs.getPropertyValue("--tx").trim() || "#000", mu = cs.getPropertyValue("--mut").trim() || "#666";
      ctx.textAlign = "center";
      const dz = (q) => q.reduce((s2, p) => s2 + p[2], 0) / q.length;
      const fs = faces.map((f) => ({ f, q: f.pts.map(proj) })).sort((a, b) => dz(b.q) - dz(a.q));
      fs.forEach(({ f, q }) => {
        ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
        ctx.fillStyle = pri; ctx.globalAlpha = f.cap ? 0.06 : 0.22; ctx.fill();
        ctx.strokeStyle = f.ci >= 0 ? COL3[f.ci % 6] : tx; ctx.globalAlpha = f.cap ? 0.3 : f.ci >= 0 ? 1 : 0.45;
        ctx.setLineDash(f.cap ? [4, 4] : []); ctx.lineWidth = f.ci >= 0 ? 2.5 : 1.2; ctx.stroke();
      });
      ctx.globalAlpha = 1; ctx.setLineDash([]);
      [0, 1, 2].forEach((i) => {
        const o = proj([0, 0, 0]), e = proj(E3(i).map((v) => v * L));
        ctx.strokeStyle = tx; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        ctx.font = "11px sans-serif"; ctx.fillStyle = mu;
        for (let k = 1; k * st <= L + 1e-9; k++) { const p = proj(E3(i).map((v) => v * k * st)); ctx.beginPath(); ctx.arc(p[0], p[1], 2, 0, 7); ctx.fill(); ctx.fillText((k * st).toFixed(dp), p[0], p[1] + 13); }
        ctx.font = "700 14px sans-serif"; ctx.fillStyle = tx; ctx.fillText(nm[i], e[0], e[1] - 8);
      });
      VT.map((v, i) => ({ v, i, p: proj(v.x) })).sort((a, b) => b.p[2] - a.p[2]).forEach(({ v, i, p }) => {
        const bst = v === best;
        ctx.beginPath(); ctx.arc(p[0], p[1], bst ? 7 : 4.5, 0, 7); ctx.fillStyle = bst ? "#e03131" : tx; ctx.fill();
        if (bst) { ctx.strokeStyle = tx; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.font = (bst ? "700 " : "600 ") + "11px sans-serif"; ctx.fillStyle = tx;
        ctx.fillText(letter(i) + " (" + v.x.map((q) => +q.toFixed(2)).join(", ") + ")", cl(p[0], 60, W - 60), p[1] - 10);
      });
    }
    const ptr = new Map(), setZ = (f) => { zm = cl(zm * f, 0.4, 6); draw(); };
    cv.onpointerdown = (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => {
      const pv = ptr.get(e.pointerId);
      if (!pv) return;
      if (ptr.size == 2) {
        const o = [...ptr.entries()].find(([id]) => id != e.pointerId)[1], d0 = Math.hypot(pv[0] - o[0], pv[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
        if (d0) zm = cl(zm * d1 / d0, 0.4, 6);
      } else { yaw += (e.clientX - pv[0]) * 0.01; pit = cl(pit + (e.clientY - pv[1]) * 0.01, -1.4, 1.4); }
      ptr.set(e.pointerId, [e.clientX, e.clientY]); draw();
    };
    cv.onpointerup = cv.onpointercancel = (e) => ptr.delete(e.pointerId);
    cv.onwheel = (e) => { e.preventDefault(); setZ(e.deltaY < 0 ? 1.2 : 1 / 1.2); };
    $("p3in").onclick = () => setZ(1.3); $("p3out").onclick = () => setZ(1 / 1.3);
    $("p3rs").onclick = () => { yaw = -0.7; pit = 0.45; zm = 1; draw(); };
    new MutationObserver(draw).observe(document.documentElement, { attributes: true });
    new MutationObserver(draw).observe(document.body, { attributes: true });
    draw();
  }

  function solveGeneral(m) {
    const nm = names(m.n), mx = m.type == "max", ge = (c) => c.op == ">=", sg = (s) => s.map(num).join(", ");
    /* Part A */
    const VT = vertices(m);
    let best = null;
    VT.forEach((v) => { if (!best || (mx ? v.z > best.z : v.z < best.z)) best = v; });
    const OE = fmtExpr(m.obj, nm);
    let h = `<div class="card"><h3>Solution Steps</h3><h4>Part A: Corner Point Principle</h4>
      <div class="step"><div class="ln"><b>${mx ? "Maximize" : "Minimize"}</b> z = ${OE}</div><div class="ln"><b>Constraint</b></div>
      ${m.cons.map((c) => `<div class="ln">${fmtExpr(c.a, nm)} ${ge(c) ? "≥" : "≤"} ${num(c.rhs)}</div>`).join("")}<div class="ln">${nm.join(", ")} ≥ 0</div></div>
      <h4>Solving the Constraints</h4>${consBoxes(m, nm).join("")}`;
    const ib = VT.length ? interBoxes(m, VT, nm) : "";
    if (ib) h += "<h4>Solving the Point of Intersection</h4>" + ib;
    if (m.n == 3 && VT.length) h += `<h4>Graph</h4><canvas id="p3" style="width:100%;height:360px;touch-action:none;border:1px solid var(--bd);border-radius:12px;background:var(--svg)"></canvas>
      <div class="zb"><button type="button" id="p3in">+</button><button type="button" id="p3out">−</button><button type="button" id="p3rs">Reset</button><small> Drag to rotate. Scroll, pinch or use + / − to zoom. Shaded = feasible region, red = optimal point.</small></div>
      <div class="ln">${m.cons.map((c, i) => `<span style="color:${COL3[i % 6]};font-weight:600;margin-right:14px;white-space:nowrap">■ ${fmtExpr(c.a, nm)} ${ge(c) ? "≥" : "≤"} ${num(c.rhs)}</span>`).join("")}</div>`;
    let zA = null, XA = null;
    if (VT.length) {
      const EX = VT.map((v) => cornerPt(m, v, nm).X), Z = EX.map((X) => X.reduce((s2, x, j) => add(s2, mul(F(m.obj[j]), x)), Z0)), bi = VT.indexOf(best);
      zA = Z[bi]; XA = EX[bi];
      h += `<h4>Corner Principle: Evaluate z = ${OE}</h4><table class="vt"><tr><th>Vertex (${nm.join(", ")})</th><th>f(${nm.join(", ")}) = ${OE}</th></tr>` +
        VT.map((v, i) => `<tr class="${v === best ? "best" : ""}"><td>${letter(i)}. ${PT3(EX[i])}${v === best ? `<span class="badge">${mx ? "MAX" : "MIN"}</span>` : ""}</td><td>${ln(`f(${EX[i].map(D).join(", ")}) = ${lin(m.obj.map((c, j) => [c, `(${S(EX[i][j])})`, 1]))} = ${mk(D(Z[i]))}`)}</td></tr>`).join("") +
        `</table><div class="ans">${mx ? "Maximum" : "Minimum"} z = ${D(Z[bi])} at (${nm.join(", ")}) = ${PT3(EX[bi])}</div>`;
    } else h += '<div class="ln">No feasible corner point was found.</div>';
    h += "</div>";
    /* Part B */
    h += '<div class="card"><h4>Part B: Simplex Method</h4>';
    let zb = null, xb = null;
    const dual = !mx && m.cons.every(ge) && m.obj.every((v) => v >= 0), direct = mx && m.cons.every((c) => !ge(c) && c.rhs >= 0);
    if (direct) {
      h += '<div class="ln">Add a slack variable to every ≤ constraint, then pivot until the Z row has no negatives.</div>';
      const sn = m.cons.map((_, i) => "s" + toSub(i + 1)), r = simplex(m.obj, m.cons.map((c) => c.a), m.cons.map((c) => c.rhs), nm, sn, tab, elim);
      h += r.h;
      if (r.T) { zb = r.z; xb = nm.map((v) => { const i = r.basis.indexOf(v); return i < 0 ? Z0 : r.T[i][r.cols.length - 1]; }); }
    } else if (dual) {
      const M = m.cons.length, yn = Array.from({ length: M }, (_, i) => "y" + toSub(i + 1)), sn = nm.map((_, i) => "s" + toSub(i + 1));
      h += `<div class="step"><div class="ln hd">Minimizing with ≥ constraints: solve the dual</div>
        <div class="ln"><b>Max w = ${fmtExpr(m.cons.map((c) => c.rhs), yn)}</b></div>
        ${nm.map((_, j) => `<div class="ln">${fmtExpr(m.cons.map((c) => c.a[j]), yn)} ≤ ${num(m.obj[j])}</div>`).join("")}<div class="ln">${yn.join(", ")} ≥ 0</div></div>`;
      const r = simplex(m.cons.map((c) => c.rhs), nm.map((_, j) => m.cons.map((c) => c.a[j])), m.obj, yn, sn, tab, elim);
      h += r.h;
      if (r.T) { zb = r.z; xb = nm.map((_, j) => r.T[M][M + j]); h += `<div class="ln">The values of ${nm.join(", ")} are read from the Z row under ${sn.join(", ")}, and min z = max w.</div>`; }
    } else h += '<div class="ln">Part B works for Maximize with ≤ constraints, or Minimize with ≥ constraints (all objective coefficients 0 or more).</div>';
    if (zb !== null) {
      const same = zA && zb.n == zA.n && zb.d == zA.d;
      h += `<div class="ln hd" style="margin-top:14px">Compare the two answers</div><div class="pinfo">
        <div><b>Corner Principle (Part A)</b><br>${zA ? mk("z = " + D(zA)) + "<br>at " + PT3(XA) : "none"}</div>
        <div><b>Optimal z (Part B, simplex)</b><br>${mk("z = " + D(zb))}<br>at ${PT3(xb)}</div></div>
        <span class="ok ${same ? "" : "bad"}">${same ? "✓ Both answers are the same" : "✗ The answers differ"}</span>`;
    }
    $("out").innerHTML = h + "</div>";
    if (m.n == 3 && VT.length) plot3($("p3"), m, VT, best, nm);
    $("out").scrollIntoView({ behavior: "smooth" });
  }

  /* >>> your own solving code can replace solveGeneral(m).  m = { type, n, obj:[..], cons:[{ a:[..], op, rhs }] } <<< */
  function solveModel(m) {
    if (fmt() == "xy" && m.type == "max" && m.cons.every((c) => c.op == "<=")) {
      const cs = m.cons.map((c) => { if (c.rhs < 0) throw "Right-hand side must be 0 or more."; return { a: c.a[0], b: c.a[1], c: c.rhs }; });
      return render({ x: m.obj[0], y: m.obj[1] }, cs);
    }
    solveGeneral(m);
  }
  window.solve = function () {
    try {
      const m = readModel();
      $("err").textContent = "";
      window.LPModel = m;
      solveModel(m);
    } catch (e) { $("err").textContent = typeof e == "string" ? e : e.message; }
  };

  /* ---------- screen: format option, objective type, constraint rows ---------- */
  const ot = document.querySelector("#solver input[readonly]"), sel = document.createElement("select");
  sel.id = "ot"; sel.innerHTML = '<option value="max">Maximize</option><option value="min">Minimize</option>';
  ot.replaceWith(sel);
  const lab = sel.previousElementSibling, vf = document.createElement("select"), vl = document.createElement("label");
  vl.textContent = "Variables Format"; vl.htmlFor = "vf"; vf.id = "vf";
  vf.innerHTML = '<option value="xy">ax + by (x, y)</option><option value="sub">ax₁ + bx₂ + cx₃ (x₁, x₂, x₃)</option>';
  lab.before(vl, vf);

  function setPlaceholders() {
    $("obj").placeholder = "e.g. " + E[fmt()].o;
    document.querySelectorAll("#cons .ce").forEach((i) => (i.placeholder = "e.g. " + E[fmt()].c));
  }
  const OPRE = /^(.*?)(<=|>=|=<|=>|≤|≥)\s*(-?[\d.]*)\s*$/, opOf = (s) => (s == "≥" || s == ">=" || s == "=>" ? ">=" : "<=");
  window.addC = function (v = "", op, rhs = "") {
    const m = OPRE.exec(v || "");
    if (m) { v = m[1]; op = opOf(m[2]); rhs = m[3]; }
    const d = document.createElement("div");
    d.className = "row";
    d.innerHTML =
      '<input class="ce" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<select class="op" aria-label="Comparison operator"><option value="<=">≤</option><option value=">=">≥</option></select>' +
      '<input class="cr" inputmode="decimal" placeholder="0" autocomplete="off">' +
      '<button type="button" title="Remove" aria-label="Remove constraint">&times;</button>';
    d.querySelector(".ce").value = fix(v || "");
    d.querySelector(".op").value = op || "<=";
    d.querySelector(".cr").value = rhs;
    d.querySelector("button").onclick = () => d.remove();
    $("cons").appendChild(d);
    setPlaceholders();
  };
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!t.matches || !t.matches("#obj, #cons .ce")) return;
    if (t.classList.contains("ce")) {
      const m = OPRE.exec(t.value);
      if (m) {
        const row = t.parentNode, r = row.querySelector(".cr");
        t.value = fix(m[1]).trimEnd();
        row.querySelector(".op").value = opOf(m[2]);
        r.value = m[3]; r.focus();
        return;
      }
    }
    const a = t.selectionStart, b = t.selectionEnd, nv = fix(t.value);
    if (nv !== t.value) { t.value = nv; try { t.setSelectionRange(a, b); } catch (x) { } }
  });
  /* switching the format converts what is already typed (x,y <-> x₁,x₂) */
  vf.onchange = () => {
    const f = vf.value;
    const cv = (s) => f == "sub"
      ? s.replace(/(?<![a-z])([xy])(?![a-z0-9₀-₉])/gi, (m, l) => "x" + SUB[l.toLowerCase() == "x" ? 1 : 2])
      : s.replace(/x₁(?![₀-₉])/g, "x").replace(/x₂(?![₀-₉])/g, "y");
    document.querySelectorAll("#obj, #cons .ce").forEach((i) => (i.value = cv(i.value)));
    setPlaceholders();
  };
  const old = [...document.querySelectorAll("#cons input")].map((i) => i.value);
  $("cons").innerHTML = "";
  old.forEach((v) => addC(v));
  setPlaceholders();
})();
