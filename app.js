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

function parse(md) {
  md = md.replace(/<!--[\s\S]*?-->/g, "");
  const groups = [];
  let cur = { title: "", items: [] };
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+)/);
    if (h) { if (cur.items.length || cur.title) groups.push(cur); cur = { title: h[1].trim(), items: [] }; continue; }
    const m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.+)/);
    if (!m) continue;
    const [name = "", budget = "", ...rest] = m[2].split("|").map(s => s.trim());
    cur.items.push({
      done: m[1] !== " ",
      star: name.startsWith("★"),
      name: name.replace(/^★\s*/, ""),
      ...parseBudget(budget),
      memo: rest.join(" | ").trim(),
    });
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
          ${i.memo ? `<div class="memo">${linkify(i.memo)}</div>` : ""}
        </div>
      </div>`).join("");
  }).join("");
  document.getElementById("list").innerHTML = html || '<p class="msg">アイテムはまだありません</p>';
}

// GitHub Pages の URL (ユーザー名.github.io/リポジトリ名) から編集リンクを作る
function setEditLink() {
  const a = document.getElementById("editLink");
  const m = location.hostname.match(/^([^.]+)\.github\.io$/);
  const repo = location.pathname.split("/").filter(Boolean)[0];
  if (m && repo) a.href = `https://github.com/${m[1]}/${repo}/edit/main/${FILE}`;
  else a.hidden = true;
}

let data;
(async () => {
  setEditLink();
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
