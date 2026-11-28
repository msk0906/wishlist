// 表示するリストは各 HTML の <body data-file="..."> で指定
const FILE = document.body.dataset.file;
const esc = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// メモ内の URL をリンクにする
const linkify = s => esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
const isUrl = u => /^https?:\/\/\S+$/.test(u);

// 項目の下にぶら下げる行の種類
const SUB_KEYS = { 登録: "by", 性能: "spec", URL: "urls", url: "urls", 良い: "good", 悪い: "bad", メモ: "memo" };
const SUB_RE = new RegExp(`^\\s+[-*]\\s+(${Object.keys(SUB_KEYS).join("|")})\\s*[:：]\\s*(.*)$`);

function parse(md) {
  md = md.replace(/<!--[\s\S]*?-->/g, "");
  const groups = [];
  let cur = { title: "", items: [] };
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+)/);
    if (h) { if (cur.items.length || cur.title) groups.push(cur); cur = { title: h[1].trim(), items: [] }; continue; }
    const m = line.match(/^\s*[-*]\s+\[( |x|X)\]\s+(.+)/);
    if (m) {
      const name = m[2].split("|")[0].trim();
      cur.items.push({
        done: m[1] !== " ",
        star: name.startsWith("★"),
        name: name.replace(/^★\s*/, ""),
        by: [], spec: [], memo: [], urls: [], good: [], bad: [],
      });
      continue;
    }
    const sub = line.match(SUB_RE);
    const last = cur.items[cur.items.length - 1];
    if (sub && last && sub[2].trim()) last[SUB_KEYS[sub[1]]].push(sub[2].trim());
  }
  groups.push(cur);
  return groups.filter(g => g.items.length);
}

// 登録者ごとに色を固定（最初に出てきた順に色1, 色2, …）
const people = [];
const personClass = name => {
  if (!people.includes(name)) people.push(name);
  return "p" + (people.indexOf(name) % 4);
};

function render(groups) {
  const showDone = document.getElementById("showDone").checked;
  const all = groups.flatMap(g => g.items);
  const todo = all.filter(i => !i.done);
  document.getElementById("count").textContent = `未購入 ${todo.length} 件 / 購入済み ${all.length - todo.length} 件`;

  const html = groups.map(g => {
    const items = g.items.filter(i => showDone || !i.done)
      .sort((a, b) => (a.done - b.done) || (b.star - a.star));
    if (!items.length) return "";
    return (g.title ? `<h2>${esc(g.title)}</h2>` : "") + items.map(i => {
      const by = i.by[0];
      const hasDetail = i.spec.length || i.memo.length || i.good.length || i.bad.length || i.urls.some(isUrl);
      return `
      <div class="item${i.done ? " done" : ""}${hasDetail ? " has-detail" : ""}">
        <div class="check">${i.done ? "✓" : ""}</div>
        <div class="body">
          <div class="row">
            <span class="name">${i.star ? '<span class="badge">優先</span>' : ""}${esc(i.name)}</span>
            ${by ? `<span class="by ${personClass(by)}">${esc(by)}</span>` : ""}
            <span class="arrow"${hasDetail ? "" : ' style="visibility:hidden"'}>▾</span>
          </div>
          ${hasDetail ? `<div class="detail">
          ${i.spec.length ? `<div class="label">ほしい性能</div><ul class="spec">${
            i.spec.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
          ${i.good.length || i.bad.length ? `<div class="label">いいところ・気になるところ</div><ul class="points">${
            i.good.map(t => `<li class="good">${esc(t)}</li>`).join("") +
            i.bad.map(t => `<li class="bad">${esc(t)}</li>`).join("")}</ul>` : ""}
          ${i.memo.length ? `<div class="label">メモ</div>${i.memo.map(t => `<div class="memo">${linkify(t)}</div>`).join("")}` : ""}
          ${i.urls.some(isUrl) ? `<div class="links">${
            i.urls.filter(isUrl).map((u, n, a) =>
              `<a href="${esc(u)}" target="_blank" rel="noopener">🔗 商品ページ${a.length > 1 ? n + 1 : ""}</a>`).join("")}</div>` : ""}
          </div>` : ""}
        </div>
      </div>`;
    }).join("");
  }).join("");
  const list = document.getElementById("list");
  list.innerHTML = html || '<p class="msg">アイテムはまだありません</p>';
  // 項目をタップすると詳細を開閉（リンクのタップは除く）
  list.querySelectorAll(".item.has-detail").forEach(el => el.onclick = e => {
    if (!e.target.closest("a")) el.classList.toggle("open");
  });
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
