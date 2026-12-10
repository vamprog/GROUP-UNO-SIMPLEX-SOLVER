/* REVIEWER page: feedback form, simplex reviewer, module downloads, teacher.
   Put module files in /files and edit the list below. */
(() => {
  const modules = [
    {
      t: "SYLLABUS OF QUANTITAVE METHOD",
      d: "",
      f: "Other Source/SYLLABUS-QM.docx",
      b: "Syllabus-QM (DOC)",
    },
    {
      t: "Module 1 - Linear Programming",
      d: "",
      f: "Other Source/Module 1- Linear Programming.pdf",
      b: "Download Module 1 (PDF)",
    },
    {
      t: "Module 2 - Simplex Method",
      d: "",
      f: "Other Source/Module 2 - Simplex Method.pptx",
      b: "Download Module 2 (PPT)",
    },
    {
      t: "Module 3 - Dual Method",
      d: "",
      f: "Other Source/Module-3-The-Dual-Method.pdf",
      b: "Download Module 3 (PDF)",
    },
  ];
  const rates = [
    ["5", "Excellent"],
    ["4", "Very Good"],
    ["3", "Good"],
    ["2", "Fair"],
    ["1", "Poor"],
  ];
  $("rev").innerHTML = `<div class="two">
    <div class="card"><h3>Submit Your Feedback</h3>
      <label for="fn">Your Name</label><input id="fn" placeholder="Enter your name">
      <label>Rating</label><div class="rate">${rates.map(([n, t]) => `<label><input type="radio" name="rt" value="${n}">${"★".repeat(n)} ${t}</label>`).join("")}</div>
      <label for="ft">Your Feedback</label><textarea id="ft" placeholder="Share your thoughts, suggestions, or issues..."></textarea>
      <button class="go" id="fs">Submit Feedback</button><p id="fe" style="color:#e03131;font-weight:600"></p>
      <h4>User Feedback</h4><div id="fl"></div></div>
    <div class="card"><h3>Simplex Method Reviewer &amp; Downloads</h3>
      <ol>
        <li><b>Standard form:</b> write Z - ax - by = 0 and add a slack variable (s1, s2, ...) to every &le; constraint.</li>
        <li><b>Initial tableau:</b> slack variables start as the basis; the Z row holds the negative objective coefficients.</li>
        <li><b>Pivot column:</b> the most negative number in the Z row.</li>
        <li><b>Pivot row:</b> the smallest positive ratio (RHS &divide; pivot column entry).</li>
        <li><b>Pivotal elimination:</b> multiply the pivot row by 1/pivot, then make every other entry of the pivot column 0.</li>
        <li><b>Stop</b> when there are no negatives in the Z row. Basic variables = RHS, non-basic = 0, Z = RHS of the Z row.</li>
      </ol>
      <h4>Modules Download</h4>
      ${modules.map((m) => `<div class="tile" style="margin-bottom:12px"><h4>${m.t}</h4>${m.d ? `<p>${m.d}</p>` : ""}<a class="cta" href="${m.f}" download>${m.b}</a></div>`).join("")}
      <h4>Our Teacher</h4>
      <div class="tile tch"><div class="av">NG<img src="Other Source/Norcelito.webp" alt="Teacher" onerror="this.remove()"></div>
        <div><h4>PTL. Norcelito Galvan</h4><div>Subject: <b>Quantitative Methods</b></div>
        <blockquote>"Mathematics is not about numbers, equations, or algorithms—it's about understanding."</blockquote></div></div>
    </div></div>`;
  let list = [];
  try {
    list = JSON.parse(localStorage.getItem("fb") || "[]");
  } catch (e) { }
  const save = () => {
    try {
      localStorage.setItem("fb", JSON.stringify(list));
    } catch (e) { }
  };
  const draw = () => {
    const box = $("fl");
    box.textContent = "";
    if (!list.length) {
      box.textContent = "No feedback yet. Be the first to share.";
      return;
    }
    list
      .map((f, i) => [f, i])
      .reverse()
      .forEach(([f, i]) => {
        const d = document.createElement("div");
        d.className = "fb";
        const b = document.createElement("b");
        b.textContent = f.n + "  " + "★".repeat(f.r);
        const p = document.createElement("div");
        p.textContent = f.t;
        const x = document.createElement("button");
        x.className = "ghost del";
        x.textContent = "Delete";
        x.setAttribute("aria-label", "Delete feedback from " + f.n);
        x.onclick = () => {
          list.splice(i, 1);
          save();
          draw();
        };
        d.append(b, p, x);
        box.append(d);
      });
  };
  $("fs").onclick = () => {
    const n = $("fn").value.trim(),
      t = $("ft").value.trim(),
      r = document.querySelector('input[name="rt"]:checked');
    $("fe").textContent = "";
    if (!n || !r || !t) {
      $("fe").textContent =
        "Enter your name, pick a rating and write your feedback.";
      return;
    }
    list.push({ n, t, r: +r.value });
    save();
    $("fn").value = $("ft").value = "";
    r.checked = false;
    draw();
  };
  draw();
})();
