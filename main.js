"use strict";
// Lowpoint Price: what a price rise or a discount does to profit, from a ```price code block.
const obsidian = require("obsidian");

const SVGNS = "http://www.w3.org/2000/svg";
const AMT_KEYS = ["price", "variable cost", "sales", "fixed cost"];
const ALIASES = { "unit price": "price", "current price": "price", "cost per unit": "variable cost", "unit cost": "variable cost", "cost": "variable cost",
  "volume": "sales", "units": "sales", "customers": "sales", "orders": "sales", "fixed costs": "fixed cost", "overheads": "fixed cost", "overhead": "fixed cost", "fixed": "fixed cost" };

function num(v) { if (typeof v === "number") return isFinite(v) ? v : NaN; const x = parseFloat(String(v == null ? "" : v).replace(/[,\s%$]/g, "")); return isFinite(x) ? x : NaN; }
function key(k) { k = String(k).toLowerCase().trim().replace(/\s+/g, " "); return ALIASES[k] || k; }

// "price 59" sets, "price +10%" / "price -20%" scales, "price +5" adds; same for variable cost, sales, fixed cost.
function parseChanges(txt) {
  const out = [], errs = [];
  String(txt).split(",").map((x) => x.trim()).filter(Boolean).forEach((part) => {
    const m = /^([a-z ]+?)\s+([+-]?)\s*([\d.,]+)\s*(%?)$/i.exec(part);
    if (!m) { errs.push(part); return; }
    const k = key(m[1]);
    if (AMT_KEYS.indexOf(k) < 0) { errs.push(part); return; }
    out.push({ k: k, sign: m[2], v: num(m[3]), pct: m[4] === "%" });
  });
  return { changes: out, errs: errs };
}

function apply(s, changes) {
  const q = Object.assign({}, s);
  (changes || []).forEach((c) => {
    if (c.sign && c.pct) q[c.k] = q[c.k] * (1 + (c.sign === "-" ? -c.v : c.v) / 100);
    else if (c.pct) q[c.k] = q[c.k] * c.v / 100;
    else q[c.k] = c.sign === "+" ? q[c.k] + c.v : c.sign === "-" ? q[c.k] - c.v : c.v;
  });
  AMT_KEYS.forEach((k) => { q[k] = Math.max(0, q[k]); });
  return q;
}

function parseBlock(src) {
  const s = { currency: "", period: "month", price: NaN, "variable cost": 0, varPct: 0, sales: NaN, "fixed cost": 0, scen: [] }, errors = [];
  let varSet = false;
  String(src).split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, "").trim();
    if (!line || line.charAt(0) === "#" || line.indexOf("//") === 0) return;
    const parts = line.split("|").map((x) => x.trim());
    if (/^(change|scenario)$/i.test(parts[0])) {
      if (parts.length < 3) { errors.push((i + 1) + ": expected change | name | price +10%, sales -5%"); return; }
      const p = parseChanges(parts.slice(2).join(","));
      if (p.errs.length) errors.push((i + 1) + ": not understood in change: " + p.errs.join(", ").slice(0, 60));
      s.scen.push({ name: parts[1] || "Change", changes: p.changes });
      return;
    }
    const m = /^([a-z ]+?)\s*:\s*(.+)$/i.exec(line);
    if (!m) { errors.push((i + 1) + ": not understood: " + line.slice(0, 60)); return; }
    const k = key(m[1]), v = m[2].trim();
    if (k === "currency") { s.currency = v.slice(0, 6); return; }
    if (k === "period") { s.period = v.slice(0, 12); return; }
    const n = num(v);
    if (isNaN(n)) { errors.push((i + 1) + ": expected a number for " + k); return; }
    if (k === "variable cost") {
      if (/%/.test(v)) s.varPct += n / 100; else s["variable cost"] = (varSet ? s["variable cost"] : 0) + Math.max(0, n);
      varSet = true;
      return;
    }
    if (AMT_KEYS.indexOf(k) >= 0) { s[k] = Math.max(0, n); return; }
    errors.push((i + 1) + ": unknown setting: " + m[1].slice(0, 30));
  });
  if (isNaN(s.price)) { errors.push("add price: what you charge per unit today"); s.price = 0; }
  if (isNaN(s.sales)) { errors.push("add sales: units or customers per " + s.period + " today"); s.sales = 0; }
  return { state: s, errors: errors };
}

// Margin per unit = price - (variable cost + variable % x price).
// Sales needed for the same gross profit = (old margin x old sales) / new margin.
function calc(s0, changes) {
  const s = apply(s0, changes), base = s0;
  const unit = (q) => q.price - q["variable cost"] - q.varPct * q.price;
  const m0 = unit(base), m = unit(s), gross0 = m0 * base.sales;
  const need = m > 0 ? gross0 / m : null;
  return { s: s, margin: m, marginPct: s.price > 0 ? m / s.price : null, need: need, needChange: need !== null && base.sales > 0 ? need / base.sales - 1 : null,
    gross: m * s.sales, profit: m * s.sales - s["fixed cost"], profitChange: m * s.sales - gross0, breakEven: m > 0 ? s["fixed cost"] / m : null };
}

function fmt(n, d) { if (n === null || n === undefined || !isFinite(n)) return "n/a"; d = d || 0; const p = Math.pow(10, d), v = Math.round(Math.abs(n) * p) / p;
  const t = v.toFixed(d).split("."); return (n < 0 && v !== 0 ? "-" : "") + t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (t[1] ? "." + t[1] : ""); }
function up(x) { return x === null || x === undefined ? null : Math.ceil(x - 1e-9); }
function pc(x, sign) { if (x === null || x === undefined || !isFinite(x)) return "n/a"; const r = Math.round(x * 1000) / 10; return (sign && r > 0 ? "+" : "") + fmt(r, Math.abs(r) < 10 && r % 1 ? 1 : 0) + "%"; }

function verdict(base, c, cur) {
  if (c.need === null) return "At this price every sale loses money: the price is at or below the cost per unit.";
  // Whole units, rounded up (never overstates what you can lose), and the % follows from those units.
  const units = up(c.need), now = base.sales, p1 = (x) => fmt(Math.abs(x) * 100, 1) + "%";
  if (Math.abs(c.needChange) < 1e-9 || units === now) return "Sales must stay at " + fmt(now) + " to keep the same gross profit.";
  if (units < now) return "You can lose up to " + p1((now - units) / now) + " of your sales (keep " + fmt(units) + " of " + fmt(now) + ") and still make the same gross profit.";
  return "You need " + p1((units - now) / now) + " more sales (" + fmt(units) + " instead of " + fmt(now) + ") just to make the same gross profit.";
}

function svg(tag, attrs, parent) { const e = document.createElementNS(SVGNS, tag); Object.keys(attrs).forEach((k) => e.setAttribute(k, String(attrs[k]))); if (parent) parent.appendChild(e); return e; }

function drawChart(el, cases, current) {
  const rowH = 30, w = 1000, left = 170, h = cases.length * rowH + 10;
  let max = current > 0 ? current : 0; cases.forEach((c) => { if (c[1].need > max) max = c[1].need; }); max = (max || 1) * 1.12;
  const g = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "lpr-chart", role: "img", "aria-label": "Sales needed for the same profit per case" }, el);
  cases.forEach((c, k) => {
    const y = 5 + k * rowH, bw = (w - left - 90) * ((c[1].need || 0) / max);
    const t = svg("text", { x: left - 8, y: y + 19, class: "lpr-label", "text-anchor": "end" }, g); t.textContent = c[0].slice(0, 20);
    svg("rect", { x: left, y: y + 4, width: Math.max(1, bw), height: rowH - 10, rx: 4, class: "lpr-bar" + (c[1].need === null || c[1].need > current + 1e-9 ? " lpr-over" : "") }, g);
    const v = svg("text", { x: left + bw + 6, y: y + 19, class: "lpr-val" }, g); v.textContent = c[1].need === null ? "never" : fmt(up(c[1].need));
  });
  if (current > 0) { const x = left + (w - left - 90) * (current / max); svg("line", { x1: x, x2: x, y1: 0, y2: h, class: "lpr-current" }, g); }
}

function render(src, el, ctx, plugin) {
  const p = parseBlock(src), s = p.state, cur = s.currency ? s.currency + " " : "";
  const base = calc(s), cases = [["Today", base]].concat(s.scen.map((x) => [x.name, calc(s, x.changes)]));
  const box = el.createDiv({ cls: "lpr-box" });
  const head = box.createDiv({ cls: "lpr-head" });
  const first = cases[1];
  head.createDiv({ cls: "lpr-big", text: first ? first[0] + ": " + verdict(s, first[1], cur) : "Margin " + cur + fmt(base.margin, 2) + " per unit (" + pc(base.marginPct) + ")" });
  const bits = ["Today: price " + cur + fmt(s.price, 2) + ", cost per unit " + cur + fmt(s.price - base.margin, 2) + ", margin " + cur + fmt(base.margin, 2) + " (" + pc(base.marginPct) + "), " +
    fmt(s.sales) + " sales a " + s.period + " = " + cur + fmt(base.gross) + " gross profit" + (s["fixed cost"] > 0 ? ", " + cur + fmt(base.profit) + " after fixed costs." : ".")];
  cases.slice(2).forEach((c) => bits.push(c[0] + ": " + verdict(s, c[1], cur)));
  head.createDiv({ cls: "lpr-lines", text: bits.join(" ") });
  drawChart(box, cases, s.sales);
  box.createDiv({ cls: "lpr-note", text: "Bars: sales per " + s.period + " needed for today's gross profit. Dashed line: your sales today. Amber bars need more sales than today." });
  const chg = (r) => (r.need === null || !(s.sales > 0) ? null : (up(r.need) - s.sales) / s.sales);
  const tblHead = ["Case", "Price", "Margin per unit", "Margin %", "Sales for same profit", "Sales change", "Sales assumed", "Profit at assumed sales"];
  const tblRows = cases.map((c) => [c[0], fmt(c[1].s.price, 2), fmt(c[1].margin, 2), pc(c[1].marginPct), c[1].need === null ? "never" : fmt(up(c[1].need)), chg(c[1]) === null ? "n/a" : (chg(c[1]) > 0 ? "+" : "") + fmt(chg(c[1]) * 100, 1) + "%",
    fmt(c[1].s.sales), fmt(c[1].profit)]);
  const t = box.createEl("table", { cls: "lpr-table" });
  const hr = t.createEl("thead").createEl("tr"); tblHead.forEach((x) => hr.createEl("th", { text: x }));
  const tb = t.createEl("tbody"); tblRows.forEach((row, k) => { const tr = tb.createEl("tr", { cls: k === 0 ? "lpr-base" : "" }); row.forEach((x) => tr.createEl("td", { text: x })); });
  proBar(plugin, box, ctx, "price", () => "**" + head.firstChild.textContent + "**\n\n" + bits.join(" ") + "\n\n" + mdTable(tblHead, tblRows) + "\n",
    () => csvText(tblHead, cases.map((c) => [c[0], Math.round(c[1].s.price * 100) / 100, Math.round(c[1].margin * 100) / 100, c[1].marginPct === null ? "" : Math.round(c[1].marginPct * 1000) / 10,
      c[1].need === null ? "" : up(c[1].need), chg(c[1]) === null ? "" : Math.round(chg(c[1]) * 1000) / 10, Math.round(c[1].s.sales), Math.round(c[1].profit)])));
  box.createDiv({ cls: "lpr-note", text: "Margin per unit = price minus cost per unit (variable cost plus any % of price, such as card fees). Sales for same profit = today's gross profit / new margin. Profit at assumed sales subtracts fixed costs. It does not predict how customers react: set 'sales -10%' in a change to test that." });
  if (p.errors.length) { const er = box.createDiv({ cls: "lpr-errors" }); er.createEl("strong", { text: "Lines skipped" }); p.errors.forEach((x) => er.createDiv({ text: "Line " + x })); }
}

// ---- Lowpoint Pro (optional, paid): license check + Copy as Markdown + Export CSV ----
const PRO_PRODUCT_ID = "SwUTTnDUFGDDcmzZxdZ3Jw==";
const PRO_URL = "https://machinebout.gumroad.com/l/lowpoint-pro-obsidian";
const PRO_DEFAULTS = { licenseKey: "", pro: false };

async function verifyLicense(key) {
  const k = String(key || "").trim();
  if (!k) return { ok: false, msg: "Paste the license key from your receipt first." };
  try {
    const r = await obsidian.requestUrl({
      url: "https://api.gumroad.com/v2/licenses/verify",
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      body: "product_id=" + encodeURIComponent(PRO_PRODUCT_ID) + "&license_key=" + encodeURIComponent(k) + "&increment_uses_count=false",
      throw: false
    });
    let j = null;
    try { j = r.json; } catch (e) { j = null; }
    const p = j && j.purchase;
    if (j && j.success && p && !p.refunded && !p.chargebacked && !p.disputed) return { ok: true, msg: "Pro is on. Thank you!" };
    return { ok: false, msg: "This key was not accepted. Check it against your receipt email." };
  } catch (e) {
    return { ok: false, msg: "Could not reach the license check. Are you online?" };
  }
}

function mdTable(head, rows) {
  const esc = (v) => String(v).replace(/\|/g, "\\|");
  return ["| " + head.map(esc).join(" | ") + " |", "|" + head.map(() => " --- |").join(""), ...rows.map((r) => "| " + r.map(esc).join(" | ") + " |")].join("\n");
}

function csvText(head, rows) {
  const q = (v) => { const s = String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [head, ...rows].map((r) => r.map(q).join(",")).join("\n") + "\n";
}

class ProModal extends obsidian.Modal {
  constructor(app, plugin) { super(app); this.plugin = plugin; }
  onOpen() {
    const c = this.contentEl;
    c.createEl("h3", { text: "Lowpoint Pro" });
    c.createEl("p", { text: "Pro adds Copy as Markdown (summary and tables ready to paste into an update, email or review note) and Export CSV (opens in Excel or Google Sheets) under every Lowpoint block, plus 9 ready money notes. One license key, paid once, works in every Lowpoint plugin (Price, Rate, MRR, Hire, Runway, Break Even, Cash Flow)." });
    const a = c.createEl("a", { text: "Get a license key (paid, US$12)", href: PRO_URL });
    a.setAttr("target", "_blank");
    c.createEl("p", { text: "Already have a key? Paste it here. It is checked once with Gumroad's license service; nothing else is sent." });
    const inp = c.createEl("input", { type: "text", placeholder: "License key" });
    inp.style.width = "100%";
    const msg = c.createDiv();
    const b = c.createEl("button", { text: "Verify", cls: "mod-cta" });
    b.onclick = async () => {
      msg.setText("Checking...");
      const r = await this.plugin.setLicense(inp.value);
      msg.setText(r.msg);
      if (r.ok) setTimeout(() => this.close(), 900);
    };
  }
  onClose() { this.contentEl.empty(); }
}

class ProSettingTab extends obsidian.PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const c = this.containerEl;
    c.empty();
    c.createEl("p", { text: "The calculator is free and complete. Lowpoint Pro (optional, paid once) adds Copy as Markdown and Export CSV buttons under each block. Verifying a key sends it once to Gumroad's license service (api.gumroad.com); nothing else leaves your vault." });
    let val = this.plugin.settings.licenseKey;
    const st = new obsidian.Setting(c).setName("License key").setDesc(this.plugin.settings.pro ? "Pro is on." : "Not verified yet.")
      .addText((t) => t.setPlaceholder("License key").setValue(val).onChange((v) => { val = v; }))
      .addButton((b) => b.setButtonText("Verify").setCta().onClick(async () => {
        st.setDesc("Checking...");
        const r = await this.plugin.setLicense(val);
        st.setDesc(r.msg);
      }));
    new obsidian.Setting(c).setName("Get Lowpoint Pro").setDesc("US$12, one time, includes 9 ready money notes.")
      .addButton((b) => b.setButtonText("Open the page").onClick(() => window.open(PRO_URL)));
  }
}

function proBar(plugin, box, ctx, kind, getMd, getCsv) {
  if (!plugin) return;
  const bar = box.createDiv({ cls: "lp-pro-bar" });
  const tag = plugin.settings.pro ? "" : " (Pro)";
  const b1 = bar.createEl("button", { text: "Copy as Markdown" + tag });
  const b2 = bar.createEl("button", { text: "Export CSV" + tag });
  b1.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    await navigator.clipboard.writeText(getMd());
    new obsidian.Notice("Copied as Markdown.");
  };
  b2.onclick = async () => {
    if (!plugin.settings.pro) return new ProModal(plugin.app, plugin).open();
    const src = (ctx && ctx.sourcePath) || "Lowpoint.md";
    const base = src.replace(/\.md$/i, "");
    const d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const path = obsidian.normalizePath(base + " " + kind + " " + day + ".csv");
    const ex = plugin.app.vault.getAbstractFileByPath(path);
    if (ex instanceof obsidian.TFile) await plugin.app.vault.modify(ex, getCsv()); else await plugin.app.vault.create(path, getCsv());
    new obsidian.Notice("Saved " + path);
  };
}
// ---- end Lowpoint Pro ----

const TEMPLATE = [
  "```price",
  "currency: USD",
  "period: month",
  "price: 49              # what you charge per unit today",
  "variable cost: 18      # cost per unit",
  "variable cost: 3%      # card and platform fees, % of price",
  "sales: 300             # units or customers per period today",
  "fixed cost: 5000       # optional, rent, salaries, software",
  "change | Raise to 55 | price 55",
  "change | Raise 10%, lose 5% | price +10%, sales -5%",
  "change | 20% off sale | price -20%",
  "change | Supplier +8% | variable cost +8%",
  "```",
  ""
].join("\n");
class LowpointPrice extends obsidian.Plugin {
  async onload() {
    this.settings = Object.assign({}, PRO_DEFAULTS, await this.loadData());
    this.addSettingTab(new ProSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("price", (src, el, ctx) => render(src, el, ctx, this));
    this.addCommand({ id: "insert-price-change-calculator", name: "Insert a price change calculator", editorCallback: (editor) => editor.replaceSelection(TEMPLATE) });
  }
  async setLicense(key) {
    const r = await verifyLicense(key);
    this.settings.licenseKey = String(key || "").trim();
    this.settings.pro = r.ok;
    await this.saveData(this.settings);
    return r;
  }
}

module.exports = LowpointPrice;
module.exports._test = { mdTable: mdTable, csvText: csvText, verifyLicense: verifyLicense, parseBlock: parseBlock, calc: calc, template: () => TEMPLATE, parseChanges: parseChanges };
