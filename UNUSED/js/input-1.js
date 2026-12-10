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
      if (ok) seen.set(x.map(num).join(","), x.map((v) => Math.abs(v) < 1e-9 ? 0 : v));
    });
    return [...seen.values()].map((x) => ({ x, z: m.obj.reduce((s, c, i) => s + c * x[i], 0) }));
  }
  /* maximize c·x, A x <= b (b >= 0).  vn = variable names, sn = slack names */
  function simplex(c, A, b, vn, sn, tab) {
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
      const p = T[pr][pc];
      T[pr] = T[pr].map((v) => v / p);
      T.forEach((r, i) => { if (i != pr) { const f = r[pc]; T[i] = r.map((v, j) => v - f * T[pr][j]); } });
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
    h += V.length
      ? `<div style="overflow-x:auto"><table class="tbl"><tr><th>Corner (${nm.join(", ")})</th><th>z</th></tr>${V.map((v) => `<tr><td>(${sg(v.x)})</td><td>${v === best ? `<mark>${num(v.z)}</mark>` : num(v.z)}</td></tr>`).join("")}</table></div>
         <div class="ln"><b>${mx ? "Largest" : "Smallest"} z = ${num(best.z)}</b> at (${sg(best.x)})</div>`
      : '<div class="ln">No feasible corner point was found.</div>';
    h += "</div>";
    /* Part B */
    h += '<div class="card"><h4>Part B: Simplex Method</h4>';
    let zb = null, xb = null;
    const dual = !mx && m.cons.every(ge) && m.obj.every((v) => v >= 0), direct = mx && m.cons.every((c) => !ge(c) && c.rhs >= 0);
    if (direct) {
      h += '<div class="ln">Add a slack variable to every ≤ constraint, then pivot until the Z row has no negatives.</div>';
      const sn = m.cons.map((_, i) => "s" + toSub(i + 1)), r = simplex(m.obj, m.cons.map((c) => c.a), m.cons.map((c) => c.rhs), nm, sn, tab);
      h += r.h;
      if (r.T) { zb = r.z; xb = nm.map((v) => { const i = r.basis.indexOf(v); return i < 0 ? 0 : r.T[i][r.cols.length - 1]; }); }
    } else if (dual) {
      const M = m.cons.length, yn = Array.from({ length: M }, (_, i) => "y" + toSub(i + 1)), sn = nm.map((_, i) => "s" + toSub(i + 1));
      h += `<div class="step"><div class="ln hd">Minimizing with ≥ constraints: solve the dual</div>
        <div class="ln"><b>Max w = ${fmtExpr(m.cons.map((c) => c.rhs), yn)}</b></div>
        ${nm.map((_, j) => `<div class="ln">${fmtExpr(m.cons.map((c) => c.a[j]), yn)} ≤ ${num(m.obj[j])}</div>`).join("")}<div class="ln">${yn.join(", ")} ≥ 0</div></div>`;
      const r = simplex(m.cons.map((c) => c.rhs), nm.map((_, j) => m.cons.map((c) => c.a[j])), m.obj, yn, sn, tab);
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
