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
  /* maximize c·x, A x <= b (b >= 0).  vn = variable names, sn = slack names */
  function simplex(c, A, b, vn, sn, tab, elim) {
    const m = A.length, n = c.length, cols = [...vn, ...sn, "RHS"], basis = sn.slice();
    const T = A.map((r, i) => [...r, ...sn.map((_, j) => +(i == j)), b[i]]);
    T.push([...c.map((v) => -v), ...sn.map(() => 0), 0]);
    let h = "", k = 0;
    for (;;) {
      let pc = -1, mn = -1e-9, pr = -1, best = Infinity;
      for (let j = 0; j < n + m; j++) if (T[m][j] < mn) { mn = T[m][j]; pc = j; }
      if (pc >= 0) for (let i = 0; i < m; i++) if (T[i][pc] > 1e-9) { const r = T[i][n + m] / T[i][pc]; if (r < best - 1e-12) { best = r; pr = i; } }
      h += tab(T, basis, cols, pc, pr, ++k);
      if (pc < 0) break;
      if (pr < 0) return { h: h + '<div class="ln">The objective is unbounded: no leaving row.</div>' };
      const p = T[pr][pc], N = T.map((r) => r.slice());
      N[pr] = T[pr].map((v) => v / p);
      T.forEach((r, i) => { if (i != pr) N[i] = r.map((v, j) => v - r[pc] * N[pr][j]); });
      h += elim(T, N, basis, cols, pc, pr);
      N.forEach((r, i) => (T[i] = r));
      basis[pr] = cols[pc];
    }
    return { h, T, basis, cols, z: T[m][n + m] };
  }
  /*END*/

  /* same look as solver.js tb(): pivot column (pc), pivot row (pr), circled pivot, Ratio column */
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
          return `<td class="${c.join(" ")}">${i == pr && j == pc ? `<span class="cir">${num(v)}</span>` : num(v)}</td>`;
        }).join("") +
        (go ? `<td>${i < m && r[pc] > 1e-9 ? `${num(r[nv])} ÷ ${num(r[pc])} = ${num(r[nv] / r[pc])}` : "-"}</td>` : "") + "</tr>";
    });
    return h + "</table></div>";
  };


  /* Pivotal Elimination table (same as solver.js et()) */
  const elim = (T, N, basis, cols, pc, pr) => {
    const m = T.length - 1, pn = cols[pc], p = T[pr][pc], nmr = (i) => (i < m ? basis[i] : "Z");
    const ord = [pr, ...T.map((_, i) => i).filter((i) => i != pr)];
    const f = (a, b) => `<span class="nb">${a}</span> <span class="nb">= ${b}</span>`;
    let h = `<h4>Pivotal Elimination Steps</h4><div style="overflow-x:auto"><table class="et"><tr><th>Column</th>${ord.map((i) => `<th>${i == pr ? f(`${nmr(pr)} × 1/${num(p)}`, pn) : f(`${nmr(i)} − ${pn}(${num(T[i][pc])})`, nmr(i))}</th>`).join("")}</tr>`;
    cols.forEach((c, j) => {
      h += `<tr><td>${c}</td>${ord.map((i) => `<td>${i == pr ? f(`${num(T[pr][j])}(1/${num(p)})`, num(N[pr][j])) : f(`${num(T[i][j])} − ${num(N[pr][j])}(${num(T[i][pc])})`, num(N[i][j]))}</td>`).join("")}</tr>`;
    });
    return h + "</table></div>";
  };

  /* Gauss-Jordan trace for the system that gives one corner point */
  function gj(A, b) {
    const k = b.length, M = A.map((r, i) => [...r, b[i]]);
    const mat = () => M.map((r) => "[ " + r.slice(0, k).map((v) => num(v).padStart(9)).join("") + " |" + num(r[k]).padStart(9) + " ]").join("\n");
    let t = mat();
    for (let c = 0; c < k; c++) {
      let p = c;
      for (let i = c + 1; i < k; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
      if (p != c) { [M[c], M[p]] = [M[p], M[c]]; t += `\n\nSwap R${c + 1} and R${p + 1}\n` + mat(); }
      const pv = M[c][c];
      M[c] = M[c].map((v) => v / pv);
      t += `\n\nR${c + 1} ÷ ${num(pv)}\n` + mat();
      for (let i = 0; i < k; i++) if (i != c && Math.abs(M[i][c]) > 1e-12) {
        const f = M[i][c];
        M[i] = M[i].map((v, j) => v - f * M[c][j]);
        t += `\n\nR${i + 1} − ${num(f)}·R${c + 1}\n` + mat();
      }
    }
    return t;
  }
  const letter = (i) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : "");
  function cornerSteps(m, V, nm) {
    const mc = m.cons.length;
    return V.map((v, vi) => {
      const cp = v.ix.filter((i) => i < mc), zr = v.ix.filter((i) => i >= mc).map((i) => i - mc);
      if (!cp.length) return "";
      const un = nm.map((_, j) => j).filter((j) => !zr.includes(j)), sg = (a) => a.map(num).join(", ");
      const eq = (c) => `${fmtExpr(c.a, nm)} ${c.op == ">=" ? "≥" : "≤"} ${num(c.rhs)}`.replace(/[≤≥]/, "=");
      const red = cp.map((i) => `${fmtExpr(un.map((j) => m.cons[i].a[j]), un.map((j) => nm[j]))} = ${num(m.cons[i].rhs)}`);
      let h = `<details><summary>Corner ${letter(vi)} = (${sg(v.x)})</summary><div class="ln">Intersection of: ${[...cp.map((i) => eq(m.cons[i])), ...zr.map((j) => nm[j] + " = 0")].join("; ")}</div>`;
      if (zr.length) h += `<div class="ln">Substitute ${zr.map((j) => nm[j] + " = 0").join(", ")}:</div>`;
      h += red.map((r) => `<div class="ln">${r}</div>`).join("");
      if (un.length == 1) h += `<div class="ln">${nm[un[0]]} = ${num(m.cons[cp[0]].rhs)} ÷ ${num(m.cons[cp[0]].a[un[0]])} = ${num(v.x[un[0]])}</div>`;
      else h += `<div class="ln">Eliminate (Gauss-Jordan):</div><div style="overflow-x:auto"><div class="ln" style="font-family:monospace;white-space:pre">${gj(cp.map((i) => un.map((j) => m.cons[i].a[j])), cp.map((i) => m.cons[i].rhs))}</div></div>`;
      return h + `<div class="ln"><b>${un.map((j) => nm[j] + " = " + num(v.x[j])).join(", ")}</b></div></details>`;
    }).join("");
  }

  /* 3D plot of the feasible region (drag to rotate) */
  function plot3(cv, m, V, best, nm) {
    const L = Math.max(...V.flatMap((v) => v.x)) * 1.5 || 1, E3 = (i) => [0, 1, 2].map((j) => +(i == j));
    const box = [0, 1, 2].map((i) => ({ a: E3(i), op: "<=", rhs: L }));
    const CV = vertices({ n: 3, obj: m.obj, cons: [...m.cons, ...box] }).map((v) => v.x);
    const planes = [...m.cons.map((c) => ({ a: c.a, r: c.rhs, cap: 0 })), ...[0, 1, 2].map((i) => ({ a: E3(i), r: 0, cap: 0 })), ...box.map((b) => ({ a: b.a, r: L, cap: 1 }))];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const faces = planes.map((P) => {
      const pts = CV.filter((x) => Math.abs(dot(P.a, x) - P.r) < 1e-6 * (1 + Math.abs(P.r)));
      if (pts.length < 3) return null;
      const c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
      const k = [0, 1, 2].sort((i, j) => Math.abs(P.a[i]) - Math.abs(P.a[j]))[0], u = cr(P.a, E3(k)), w = cr(P.a, u);
      const ang = (p) => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return Math.atan2(dot(d, w), dot(d, u)); };
      return { pts: pts.sort((p, q) => ang(p) - ang(q)), cap: P.cap };
    }).filter(Boolean);
    let yaw = -0.7, pit = 0.45, W = 0, H = 0;
    const ctx = cv.getContext("2d");
    const proj = (p) => {
      const a = (p[0] - L / 2) / L, b = (p[1] - L / 2) / L, c = (p[2] - L / 2) / L, S = Math.min(W, H) * 0.5;
      const x1 = a * Math.cos(yaw) - b * Math.sin(yaw), y1 = a * Math.sin(yaw) + b * Math.cos(yaw);
      return [W / 2 + x1 * S, H / 2 - (c * Math.cos(pit) + y1 * Math.sin(pit)) * S, y1 * Math.cos(pit) - c * Math.sin(pit)];
    };
    function draw() {
      const dpr = window.devicePixelRatio || 1;
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cs = getComputedStyle(cv), pri = cs.getPropertyValue("--pri").trim() || "#0b7a45", tx = cs.getPropertyValue("--tx").trim() || "#000";
      ctx.font = "600 13px sans-serif"; ctx.textAlign = "center";
      const fs = faces.map((f) => ({ f, q: f.pts.map(proj) })).sort((a, b) => b.q.reduce((s, p) => s + p[2], 0) / b.q.length - a.q.reduce((s, p) => s + p[2], 0) / a.q.length);
      fs.forEach(({ f, q }) => {
        ctx.beginPath(); q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
        ctx.fillStyle = pri; ctx.globalAlpha = f.cap ? 0.07 : 0.3; ctx.fill();
        ctx.strokeStyle = pri; ctx.globalAlpha = f.cap ? 0.3 : 0.9; ctx.setLineDash(f.cap ? [4, 4] : []); ctx.lineWidth = 1.5; ctx.stroke();
      });
      ctx.globalAlpha = 1; ctx.setLineDash([]);
      [0, 1, 2].forEach((i) => {
        const o = proj([0, 0, 0]), e = proj(E3(i).map((v) => v * L));
        ctx.strokeStyle = tx; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        ctx.fillStyle = tx; ctx.fillText(nm[i] + " (" + num(L) + ")", e[0], e[1] - 7);
      });
      V.map((v, i) => ({ v, i, p: proj(v.x) })).sort((a, b) => b.p[2] - a.p[2]).forEach(({ v, i, p }) => {
        const bst = v === best;
        ctx.beginPath(); ctx.arc(p[0], p[1], bst ? 7 : 4.5, 0, 7); ctx.fillStyle = bst ? "#f59e0b" : tx; ctx.fill();
        if (bst) { ctx.strokeStyle = tx; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.fillStyle = tx; ctx.fillText(letter(i), p[0] + 10, p[1] - 8);
      });
    }
    let dn = null;
    cv.onpointerdown = (e) => { dn = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!dn) return; yaw += (e.clientX - dn[0]) * 0.01; pit = Math.max(-1.4, Math.min(1.4, pit + (e.clientY - dn[1]) * 0.01)); dn = [e.clientX, e.clientY]; draw(); };
    cv.onpointerup = cv.onpointercancel = () => (dn = null);
    new MutationObserver(draw).observe(document.documentElement, { attributes: true });
    new MutationObserver(draw).observe(document.body, { attributes: true });
    draw();
  }

  function solveGeneral(m) {
    const nm = names(m.n), mx = m.type == "max", ge = (c) => c.op == ">=", sg = (s) => s.map(num).join(", ");
    /* Part A */
    const V = vertices(m);
    let best = null;
    V.forEach((v) => { if (!best || (mx ? v.z > best.z : v.z < best.z)) best = v; });
    let h = `<div class="card"><h3>Solution Steps</h3>
      <div class="step"><div class="ln hd">Model</div><div class="ln"><b>${mx ? "Max" : "Min"} z = ${fmtExpr(m.obj, nm)}</b></div>
      ${m.cons.map((c) => `<div class="ln">${fmtExpr(c.a, nm)} ${ge(c) ? "≥" : "≤"} ${num(c.rhs)}</div>`).join("")}<div class="ln">${nm.join(", ")} ≥ 0</div></div>
      <h4>Part A: Corner Point Principle</h4>
      <div class="ln">Every corner of the feasible region is where ${m.n} boundary lines or planes meet. Check each corner and compute z.</div>`;
    const steps = V.length ? cornerSteps(m, V, nm) : "";
    h += V.length
      ? `<div style="overflow-x:auto"><table class="tbl"><tr><th>Corner</th><th>(${nm.join(", ")})</th><th>z</th></tr>${V.map((v, i) => `<tr><td><b>${letter(i)}</b></td><td>(${sg(v.x)})</td><td>${v === best ? `<mark>${num(v.z)}</mark>` : num(v.z)}</td></tr>`).join("")}</table></div>
         ${m.n == 3 ? '<div class="ln hd" style="margin-top:12px">3D view of the feasible region</div><canvas id="p3" style="width:100%;height:340px;touch-action:none;border:1px solid var(--bd);border-radius:12px;background:var(--svg)"></canvas><div class="ln" style="font-size:13px">Drag to rotate. The shaded solid is the feasible region (cut by dashed lines if it keeps going). The orange point is the best corner.</div>' : ""}
         ${steps ? '<h4>Solving the intersections</h4><div class="ln">Tap a corner to see how its point was solved.</div>' + steps : ""}
         <div class="ln" style="margin-top:10px"><b>${mx ? "Largest" : "Smallest"} z = ${num(best.z)}</b> at corner ${letter(V.indexOf(best))} (${sg(best.x)})</div>`
      : '<div class="ln">No feasible corner point was found.</div>';
    h += "</div>";
    /* Part B */
    h += '<div class="card"><h4>Part B: Simplex Method</h4>';
    let zb = null, xb = null;
    const dual = !mx && m.cons.every(ge) && m.obj.every((v) => v >= 0), direct = mx && m.cons.every((c) => !ge(c) && c.rhs >= 0);
    if (direct) {
      h += '<div class="ln">Add a slack variable to every ≤ constraint, then pivot until the Z row has no negatives.</div>';
      const sn = m.cons.map((_, i) => "s" + toSub(i + 1)), r = simplex(m.obj, m.cons.map((c) => c.a), m.cons.map((c) => c.rhs), nm, sn, tab, elim);
      h += r.h;
      if (r.T) { zb = r.z; xb = nm.map((v) => { const i = r.basis.indexOf(v); return i < 0 ? 0 : r.T[i][r.cols.length - 1]; }); }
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
      const same = best && Math.abs(best.z - zb) < 1e-6;
      h += `<div class="ln hd" style="margin-top:14px">Compare the two answers</div><div class="pinfo">
        <div><b>Corner Principle (Part A)</b><br>${best ? "z = " + num(best.z) + "<br>at (" + sg(best.x) + ")" : "none"}</div>
        <div><b>Simplex (Part B)</b><br>z = ${num(zb)}<br>at (${sg(xb)})</div></div>
        <span class="ok ${same ? "" : "bad"}">${same ? "✓ Both answers are the same" : "✗ The answers differ"}</span>`;
    }
    $("out").innerHTML = h + "</div>";
    if (m.n == 3 && V.length) plot3($("p3"), m, V, best, nm);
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
