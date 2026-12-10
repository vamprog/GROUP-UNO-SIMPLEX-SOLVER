/* HOME page: hero, features, simplex definitions */
(() => {
  const features = [
    ["Interactive Tables", "View detailed simplex tableaus with pivot column, pivot row, pivot element and ratios."],
    ["Step-by-Step Solution", "See every iteration of the simplex method with clear explanations and calculations."],
    ["Auto Non-Negativity", "x ≥ 0 and y ≥ 0 are added automatically, along with every slack variable."],
    ["Detailed Results", "Get the complete solution with the optimal value and the value of each variable."],
  ];
  const terms = [
    ["Linear Programming (LP)", "A method for finding the best value of a linear objective function while satisfying a set of linear constraints."],
    ["Objective function", "The expression to maximize or minimize, such as Z = 1.5x + 1.2y."],
    ["Constraint", "A linear inequality that limits the decision variables, such as 2x + 3y ≤ 24."],
    ["Decision variables", "The unknowns being solved for. This calculator uses x and y."],
    ["Feasible region", "The set of all points that satisfy every constraint, including x ≥ 0 and y ≥ 0."],
    ["Corner point principle", "If a maximum exists, it occurs at a corner point (vertex) of the feasible region, so Z is evaluated at every vertex."],
    ["Slack variable", "A non-negative variable (s1, s2, ...) added to a ≤ constraint to turn it into an equation."],
    ["Standard form", "The objective written as Z - ax - by = 0 and every constraint written as an equation with its slack variable."],
    ["Simplex tableau", "A table of coefficients and right-hand sides (RHS) that is updated at every iteration."],
    ["Pivot column / row / element", "The pivot column is the most negative value in the Z row. The pivot row has the smallest positive ratio (RHS ÷ column entry). The pivot element is where they meet."],
    ["Pivotal elimination", "Multiply the pivot row by 1/pivot element, then make every other entry in the pivot column 0."],
    ["Optimal solution", "Reached when the Z row has no negative values. Basic variables equal the RHS, non-basic variables are 0, and Z equals the RHS of the Z row."],
  ];
  $("home").innerHTML = `
    <div class="hero"><h2>Linear Programming Simplex Method Solver</h2>
      <p>Optimize your linear programming problems with our interactive simplex method calculator.</p>
      <button class="cta" id="start">Get Started</button></div>
    <div class="grid">${features.map(([t, d]) => `<div class="tile"><h4>${t}</h4><p>${d}</p></div>`).join("")}</div>
    <div class="card" style="margin-top:22px"><h3>Simplex Terms You Will See in the Solver</h3>
      ${terms.map(([t, d]) => `<details><summary>${t}</summary><p>${d}</p></details>`).join("")}</div>`;
  $("start").onclick = () => show("solver", document.querySelector('nav button[data-t="Simplex Method"]'));
})();
