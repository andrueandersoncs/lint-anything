// A fixed snapshot of the checkout-api example. This public demo never
// connects to a project, model, or local dashboard.
const days = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const date = age => days.format(Date.UTC(2026, 11, 16 - age));
const metrics = [
  {
    label: "rule", total: 180,
    daily: [
      3,6,0,0,0,0,3,1,0,2,2,1,0,0,1,1,2,3,1,2,0,0,2,2,1,0,0,2,3,2,
      3,4,4,3,0,0,1,3,2,1,1,3,1,1,0,2,0,2,3,1,3,2,2,2,1,0,0,0,0,1,
      3,1,2,1,0,1,1,1,2,1,3,0,1,2,2,2,1,1,0,2,2,0,0,0,0,1,0,0,0,3
    ]
  },
  {
    label: "fix", total: 582,
    daily: [
      3,2,7,4,5,0,7,6,4,3,3,4,5,3,2,3,4,5,3,5,4,2,4,7,2,7,5,5,5,4,
      7,8,5,0,7,3,5,6,8,3,4,6,5,7,8,8,3,4,6,6,4,2,6,1,7,6,7,10,8,2,
      4,10,5,5,5,3,7,7,12,4,8,4,11,5,8,9,10,12,7,4,6,3,16,13,9,5,8,5,16,25
    ]
  }
];

const rules = [
  {
    name: "thin-routes", summary: "Keep pricing out of route handlers.",
    counts: { 7: 2, 30: 11, 90: 38, 0: 48 },
    session: "Claude Code", learned: "Aug 19",
    quote: "Move that discount out of checkout. Pricing decisions belong in the pricing service.",
    fixes: [
      [2, "routes/returns.ts", "const amount = order.paid - 8", "const amount = pricing.refund(order)"],
      [4, "routes/shipping.ts", "const fee = cart.total >= 50 ? 0 : 5", "const fee = pricing.shipping(cart)"],
      [7, "routes/renewal.ts", "const total = plan.vip ? plan.price * 0.9 : plan.price", "const total = pricing.renewal(plan)"]
    ]
  },
  {
    name: "error-context", summary: "Preserve the original error.",
    counts: { 7: 2, 30: 15, 90: 35, 0: 36 },
    session: "Codex", learned: "Sep 1",
    quote: "Can we keep the original error as the cause? Otherwise we lose the stack trace when we add that context.",
    fixes: [
      [3, "billing/charge.ts", 'throw new Error("Charge failed")', 'throw new Error("Charge failed", { cause })'],
      [6, "orders/sync.ts", 'throw new Error("Sync failed: " + cause.message)', 'throw new Error("Sync failed", { cause })']
    ]
  },
  {
    name: "shared-dates", summary: "Use the shared date formatter.",
    counts: { 7: 2, 30: 7, 90: 28, 0: 29 },
    session: "Codex", learned: "Sep 10",
    quote: "Use the shared date formatter in this receipt. All our customer emails should show dates the same way.",
    fixes: [
      [0, "email/dispatch.ts", "const day = order.sentAt.toLocaleDateString()", "const day = formatDate(order.sentAt, locale)"],
      [6, "email/reminder.ts", 'const due = bill.dueAt.toLocaleDateString("en-US")', "const due = formatDate(bill.dueAt, locale)"]
    ]
  }
];

const root = document.querySelector("#project-impact");
const periods = root.querySelectorAll("[data-days]");
const controls = root.querySelectorAll(".fix-controls button");
let period = 0;
let selected = rules[0];
let fixIndex = 0;

function chart(panel, metric) {
  const values = metric.daily.slice(-(period || 30));
  const max = Math.max(...values);
  const sum = values.reduce((total, n) => total + n, 0);
  const count = n => n + " " + metric.label + (n === 1 ? "" : metric.label === "fix" ? "es" : "s");
  panel.querySelector("strong").textContent = period ? sum : metric.total;
  const plot = panel.querySelector(".daily");
  const caption = document.createElement("span");
  panel.querySelector(".chart-key").replaceChildren(date(values.length - 1), caption, date(0));
  const total = count(sum) + " in " + values.length + " days";
  let index = values.length - 1;
  function inspect(next) {
    plot.children[index].classList.remove("current");
    index = Math.min(values.length - 1, Math.max(0, next));
    const detail = date(values.length - 1 - index) + " · " + count(values[index]);
    const inspecting = plot.matches(":hover, :focus");
    plot.setAttribute("aria-valuenow", index + 1);
    plot.setAttribute("aria-valuetext", detail);
    plot.children[index].classList.toggle("current", inspecting);
    caption.textContent = inspecting ? detail : total;
  }
  plot.replaceChildren(...values.map((n, i) => {
    const bar = document.createElement("span");
    if (!n) bar.className = "zero";
    bar.style.setProperty("--height", (100 * n / max) + "%");
    bar.onpointerenter = () => inspect(i);
    return bar;
  }));
  plot.setAttribute("aria-valuemin", 1);
  plot.setAttribute("aria-valuemax", values.length);
  plot.onfocus = plot.onblur = plot.onpointerleave = () => inspect(index);
  plot.onkeydown = event => {
    const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1, Home: 0, End: values.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    inspect(next);
  };
  inspect(index);
}

function showFix(step = 0) {
  const fixes = selected.fixes.filter(([age]) => !period || age < period);
  fixIndex = (fixIndex + step + fixes.length) % fixes.length;
  const [age, path, before, after] = fixes[fixIndex];
  const file = document.createElement("code");
  file.textContent = "src/" + path + " · " + date(age);
  const diff = document.createElement("pre");
  for (const [kind, label, line] of [["removed", "Flagged", before], ["added", "Passed", after]]) {
    const code = document.createElement("code");
    const name = document.createElement("span");
    name.textContent = label;
    code.className = kind;
    code.append(name, line);
    diff.append(code);
  }
  root.querySelector(".fix-controls span").textContent = (fixIndex + 1) + " / " + fixes.length;
  root.querySelector(".fix-content").replaceChildren(file, diff);
}

function selectRule(rule) {
  selected = rule;
  fixIndex = 0;
  for (const button of root.querySelectorAll(".featured-rules button")) {
    button.setAttribute("aria-pressed", button.dataset.rule === rule.name);
  }
  root.querySelector(".impact-quote h3 span").textContent = rule.session + " session · " + rule.learned;
  root.querySelector("blockquote").textContent = "“" + rule.quote + "”";
  showFix();
}

function showPeriod(value) {
  period = value;
  for (const button of periods) button.setAttribute("aria-pressed", Number(button.dataset.days) === period);
  root.querySelectorAll(".impact-metric").forEach((panel, i) => chart(panel, metrics[i]));
  const ranked = rules.toSorted((a, b) => b.counts[period] - a.counts[period]);
  const buttons = ranked.map(rule => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.rule = rule.name;
    button.setAttribute("aria-controls", "impact-evidence");
    button.innerHTML = '<code></code><strong></strong><span></span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>';
    button.querySelector("code").textContent = rule.name;
    button.querySelector("strong").textContent = rule.counts[period];
    button.querySelector("span").textContent = rule.summary;
    button.onclick = () => selectRule(rule);
    return button;
  });
  root.querySelector(".featured-rules").replaceChildren(...buttons);
  selectRule(selected);
}

controls[0].onclick = () => showFix(-1);
controls[1].onclick = () => showFix(1);
document.querySelector(".impact-jump").onclick = () => selectRule(rules[0]);
for (const button of periods) button.onclick = () => showPeriod(Number(button.dataset.days));
showPeriod(0);
