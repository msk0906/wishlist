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

  const shown = [];
  const html = groups.map(g => {
    const items = g.items.filter(i => showDone || !i.done)
      .sort((a, b) => (a.done - b.done) || (b.star - a.star));
    if (!items.length) return "";
    return (g.title ? `<h2>${esc(g.title)}</h2>` : "") + '<div class="grid">' + items.map(i => {
      i.category = g.title;
      const by = i.by[0];
      return `
      <button class="tile${i.done ? " done" : ""}${i.star ? " star" : ""}" data-i="${shown.push(i) - 1}">
        ${i.star ? '<span class="badge">優先</span>' : ""}
        <span class="tile-name">${esc(i.name)}</span>
        <span class="tile-foot">
          ${by ? `<span class="by ${personClass(by)}">${esc(by)}</span>` : ""}
          ${i.urls.some(isUrl) ? '<span class="has-url" title="候補あり">🔗</span>' : ""}
          ${i.done ? '<span class="done-mark">購入済み</span>' : ""}
        </span>
      </button>`;
    }).join("") + "</div>";
  }).join("");
  const list = document.getElementById("list");
  list.innerHTML = html || '<p class="msg">アイテムはまだありません</p>';
  // タイルをタップすると詳細を表示
  list.querySelectorAll(".tile").forEach(el => el.onclick = () => openSheet(shown[el.dataset.i]));
}

// 詳細シート（下から出てくる）
function openSheet(i) {
  const by = i.by[0];
  const urls = i.urls.filter(isUrl);
  document.getElementById("sheetBody").innerHTML = `
    <div class="sheet-head">
      ${i.star ? '<span class="badge">優先</span>' : ""}
      <h3>${esc(i.name)}</h3>
    </div>
    <div class="sheet-meta">
      ${by ? `<span class="by ${personClass(by)}">${esc(by)}</span>` : ""}
      ${i.category ? `<span>${esc(i.category)}</span>` : ""}
      ${i.done ? "<span>購入済み</span>" : ""}
    </div>
    ${i.spec.length ? `<div class="label">ほしい性能</div><ul class="spec">${
      i.spec.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${i.good.length || i.bad.length ? `<div class="label">良いトコ・悪いトコ</div><ul class="points">${
      i.good.map(t => `<li class="good">${esc(t)}</li>`).join("") +
      i.bad.map(t => `<li class="bad">${esc(t)}</li>`).join("")}</ul>` : ""}
    ${i.memo.length ? `<div class="label">メモ</div>${i.memo.map(t => `<div class="memo">${linkify(t)}</div>`).join("")}` : ""}
    ${urls.length ? `<div class="label">候補の商品</div><div class="links">${
      urls.map((u, n) => `<a href="${esc(u)}" target="_blank" rel="noopener">🔗 商品ページ${urls.length > 1 ? n + 1 : ""}</a>`).join("")}</div>` : ""}
    ${!i.spec.length && !i.good.length && !i.bad.length && !i.memo.length && !urls.length
      ? '<p class="msg" style="padding:16px 0">詳細はまだありません</p>' : ""}`;
  document.getElementById("sheet").hidden = false;
}
function closeSheet() { document.getElementById("sheet").hidden = true; }

// 自宅用ページ：初回だけ名前を登録（このスマホに保存）
const NAME_KEY = "wishlist-name";
function setupName() {
  if (!document.body.classList.contains("home")) return;
  const reg = document.getElementById("register");
  const me = document.getElementById("me");
  const show = () => {
    const name = localStorage.getItem(NAME_KEY);
    reg.hidden = !!name;
    me.innerHTML = name ? `👤 ${esc(name)} <a href="#" id="changeName">変更</a>` : "";
    if (name) document.getElementById("changeName").onclick = e => {
      e.preventDefault();
      document.getElementById("regName").value = name;
      reg.hidden = false;
    };
  };
  document.getElementById("regBtn").onclick = () => {
    const v = document.getElementById("regName").value.trim();
    if (!v) return document.getElementById("regName").focus();
    localStorage.setItem(NAME_KEY, v);
    show();
  };
  show();
}
setupName();
document.getElementById("sheet").onclick = e => {
  if (e.target.id === "sheet" || e.target.closest(".sheet-close")) closeSheet();
};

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
