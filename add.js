// add.html?list=home（自宅用）または ?list=me（自分用）
const LIST = new URLSearchParams(location.search).get("list") === "me" ? "me" : "home";
const FILE = `lists/${LIST}.md`;
const $ = id => document.getElementById(id);

if (LIST === "home") document.body.classList.add("home");
$("title").textContent = LIST === "home" ? "🏠 自宅用に追加" : "🙋 自分用に追加";
$("back").href = LIST === "home" ? "home.html" : "./";

// 名前は自宅用のみ（自分用は自分しか書かないので不要）
const NAME_KEY = "wishlist-name";
function showForm() {
  $("register").hidden = true;
  $("form").hidden = false;
  const name = localStorage.getItem(NAME_KEY);
  $("who").innerHTML = LIST === "home"
    ? `登録者：<b>${name.replace(/[<>&]/g, "")}</b> <a href="#" id="changeName">変更</a>` : "";
  const c = $("changeName");
  if (c) c.onclick = e => { e.preventDefault(); localStorage.removeItem(NAME_KEY); start(); };
}
function start() {
  if (LIST === "home" && !localStorage.getItem(NAME_KEY)) {
    $("register").hidden = false;
    $("form").hidden = true;
  } else showForm();
}
$("regBtn").onclick = () => {
  const v = $("regName").value.trim();
  if (!v) return $("regName").focus();
  localStorage.setItem(NAME_KEY, v);
  showForm();
};

// カテゴリは今のリストの「## 見出し」から作る
(async () => {
  let cats = [];
  try {
    const md = await (await fetch(FILE + "?t=" + Date.now(), { cache: "no-store" })).text();
    cats = [...md.matchAll(/^##\s+(.+)$/gm)].map(m => m[1].trim());
  } catch (e) {}
  $("category").innerHTML = '<option value="">選ばない</option>' + cats.map(c => `<option>${c.replace(/[<>&]/g, "")}</option>`).join("")
    + '<option value="__new">＋ 新しいカテゴリ</option>';
  $("category").onchange = () => { $("newCategory").hidden = $("category").value !== "__new"; };
})();

// 保存（保存先はまだ未接続）
$("form").onsubmit = e => {
  e.preventDefault();
  alert("（イメージ）ここで保存されます。保存先はまだつないでいません。");
};

start();
