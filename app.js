// 表示するリストは各 HTML の <body data-file="..."> で指定
const FILE = document.body.dataset.file;
const yen = n => "¥" + n.toLocaleString("ja-JP");
const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// 「5000」「3000〜8000」「〜3000」「5000〜」を { min, max } に
function parseBudget(s) {
  const num = t => { const n = parseInt((t || "").replace(/[^\d]/g, ""), 10); return isNaN(n) ? null : n; };
  if (!/\d/.test(s)) return { min: null, max: null };
  const parts = s.split(/[〜~\-－ー]/);
  if (parts.length === 1) { const n = num(s); return { min: n, max: n }; }
  return { min: num(parts[0]), max: num(parts[1]) };
}
function budgetText(i) {
  if (i.min == null && i.max == null) return "";
  if (i.min === i.max) return yen(i.min);
  return (i.min != null ? yen(i.min) : "") + "〜" + (i.max != null ? yen(i.max) : "");
}
// メモ内の URL をリンクにする
const linkify = s => esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);

const isUrl = u => /^https?:\/\/\S+$/.test(u);

function parse(md) {
  md = md.replace(/<!--[\s\S]*?-->/g, "");
  const groups = [];
  let cur = { title: "", items: [] };
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+)/);
    if (h) { if (cur.items.length || cur.title) groups.push(cur); cur = { title: h[1].trim(), items: [] }; continue; }
    const m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.+)/);
    if (m) {
      const [name = "", budget = "", ...rest] = m[2].split("|").map(s => s.trim());
      const memo = rest.join(" | ").trim();
      cur.items.push({
        done: m[1] !== " ",
        star: name.startsWith("★"),
        name: name.replace(/^★\s*/, ""),
        ...parseBudget(budget),
        memo: memo ? [memo] : [], urls: [], good: [], bad: [],
      });
      continue;
    }
    // 直前のアイテムにぶら下がる行:  - URL: / - 良い: / - 悪い: / - メモ:
    const sub = line.match(/^\s+[-*]\s+(URL|url|良い|悪い|メモ)\s*[:：]\s*(.*)$/);
    const last = cur.items[cur.items.length - 1];
    if (sub && last && sub[2].trim()) {
      const key = { URL: "urls", url: "urls", 良い: "good", 悪い: "bad", メモ: "memo" }[sub[1]];
      last[key].push(sub[2].trim());
    }
  }
  groups.push(cur);
  return groups.filter(g => g.items.length);
}

function render(groups) {
  const showDone = document.getElementById("showDone").checked;
  const all = groups.flatMap(g => g.items);
  const todo = all.filter(i => !i.done);
  document.getElementById("count").textContent = `未購入 ${todo.length} 件 / 購入済み ${all.length - todo.length} 件`;
  const lo = todo.reduce((s, i) => s + (i.min ?? 0), 0);
  const hi = todo.reduce((s, i) => s + (i.max ?? i.min ?? 0), 0);
  document.getElementById("total").textContent = lo === hi ? yen(lo) : `${yen(lo)}〜${yen(hi)}`;

  const html = groups.map(g => {
    const items = g.items.filter(i => showDone || !i.done)
      .sort((a, b) => (a.done - b.done) || (b.star - a.star));
    if (!items.length) return "";
    return (g.title ? `<h2>${esc(g.title)}</h2>` : "") + items.map(i => `
      <div class="item${i.done ? " done" : ""}">
        <div class="check">${i.done ? "✓" : ""}</div>
        <div class="body">
          <div class="row">
            <span class="name">${i.star ? '<span class="badge">優先</span>' : ""}${esc(i.name)}</span>
            <span class="price">${budgetText(i)}</span>
          </div>
          ${i.memo.map(t => `<div class="memo">${linkify(t)}</div>`).join("")}
          ${i.good.length || i.bad.length ? `<ul class="points">${
            i.good.map(t => `<li class="good">${esc(t)}</li>`).join("") +
            i.bad.map(t => `<li class="bad">${esc(t)}</li>`).join("")}</ul>` : ""}
          ${i.urls.some(isUrl) ? `<div class="links">${
            i.urls.filter(isUrl).map((u, n, a) =>
              `<a href="${esc(u)}" target="_blank" rel="noopener">🔗 商品ページ${a.length > 1 ? n + 1 : ""}</a>`).join("")}</div>` : ""}
        </div>
      </div>`).join("");
  }).join("");
  document.getElementById("list").innerHTML = html || '<p class="msg">アイテムはまだありません</p>';
}

let data;
(async () => {
  document.getElementById("showDone").onchange = () => data && render(data);
  try {
    const res = await fetch(FILE + "?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    data = parse(await res.text());
    render(data);
  } catch (e) {
    document.getElementById("list").innerHTML = '<p class="msg">リストを読み込めませんでした</p>';
  }
})();
