const profiles = {
  monk:{combat:["melee"],priority:["mobile"],control:["medium","complex"],theme:["weapon"]},
  mercenary:{combat:["ranged"],priority:["safe","flexible"],control:["medium"],theme:["weapon"]},
  warrior:{combat:["melee"],priority:["safe","simple"],control:["simple","medium"],theme:["weapon"]},
  sorceress:{combat:["magic","minion"],priority:["safe","flexible"],control:["medium"],theme:["spell","companion"]},
  huntress:{combat:["melee","ranged","minion"],priority:["flexible"],control:["medium"],theme:["weapon","companion"]},
  ranger:{combat:["ranged"],priority:["safe","mobile"],control:["simple","medium"],theme:["weapon"]},
  witch:{combat:["magic","minion"],priority:["safe","simple"],control:["simple","medium"],theme:["spell","companion"]},
  druid:{combat:["magic","melee"],priority:["flexible"],control:["medium"],theme:["nature","spell"]},
  shadow:{combat:["melee","ranged"],priority:["mobile","flexible"],control:["medium","complex"],theme:["weapon"]},
  duelist:{combat:["melee"],priority:["safe","mobile"],control:["medium"],theme:["weapon"]}
};

const form = document.getElementById("class-check-form");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const answers = Object.fromEntries(new FormData(form));
  const [classes, builds, catalog] = await Promise.all([fetch("/data/classes.json").then(r=>r.json()), fetch("/data/builds.json").then(r=>r.json()), fetch("/data/note-catalog.json").then(r=>r.json()).catch(()=>null)]);
  const scored = classes.map((item) => {
    const p = profiles[item.slug];
    let score = 0; const reasons = [];
    if (answers.combat === "any" || p.combat.includes(answers.combat)) { score += 3; reasons.push("好きな戦い方と一致"); }
    if (p.priority.includes(answers.priority)) { score += 2; reasons.push("重視点と一致"); }
    if (p.control.includes(answers.control)) { score += 1; reasons.push("希望する操作量と一致"); }
    if (answers.theme === "any" || p.theme.includes(answers.theme)) { score += 2; reasons.push("好きなテーマと一致"); }
    return {item, score, reasons, builds:builds.filter(b=>b.classSlug===item.slug)};
  }).sort((a,b)=>b.score-a.score);
  const best = scored[0].score;
  const result = scored.filter(x=>x.score >= Math.max(3,best-1)).slice(0,3);
  const cards = document.getElementById("class-check-cards"); cards.replaceChildren();
  result.forEach(({item,reasons,builds}) => {
    const card=document.createElement("article"); card.className="quiz-result-card";
    const title=document.createElement("h3"); title.textContent=item.name;
    const why=document.createElement("p"); why.textContent=`理由：${reasons.join("・") || item.tagline}`;
    const build=document.createElement("p"); build.textContent=`掲載ビルド：${builds.map(x=>x.name).join("、") || "資料で整理中"}`;
    const link=document.createElement("a"); link.className="button"; link.href=`/classes/${item.slug}/`; link.textContent="この職業のおすすめビルドを見る";
    card.append(title,why,build,link); cards.append(card);
  });
  // One paid article matched to the top result: that class's representative build guide.
  document.getElementById("class-check-note-cta")?.remove();
  if (catalog && result.length) {
    const top = result[0].item;
    const buildId = catalog.classRepresentative[top.slug];
    const product = catalog.builds[buildId] || catalog.products.beginner;
    const buildName = builds.find((b) => b.id === buildId)?.name;
    const sale = product.salePrice ? `${Number(product.saleUntil.split("-")[1])}月${Number(product.saleUntil.split("-")[2])}日までセール¥${product.salePrice.toLocaleString("ja-JP")}（通常¥${product.price.toLocaleString("ja-JP")}）` : `¥${product.price.toLocaleString("ja-JP")}`;
    const box = document.createElement("aside");
    box.id = "class-check-note-cta"; box.className = "next-box note-paid";
    const head = document.createElement("b");
    head.textContent = `あなたは${top.name}向き。Actを最後まで進めるなら`;
    const body = document.createElement("p");
    body.textContent = buildName ? `代表ビルド「${buildName}」の完全攻略では、必須パッシブと取る順番、部位別の装備オプション、Act別の詰まり対策を1本にまとめています（有料部分約${product.paidChars.toLocaleString("ja-JP")}字）。` : `初心者完全ガイドでは、クラス選びからAct攻略、エンドゲーム入門までを1本にまとめています（有料部分約${product.paidChars.toLocaleString("ja-JP")}字）。`;
    const link = document.createElement("a");
    link.href = `https://note.com/fresh_okapi3816/n/${product.key}?utm_source=poe2-build-navi&utm_medium=referral&utm_campaign=note_cta&utm_content=diagnosis_class_${product.key}`;
    link.target = "_blank"; link.rel = "noopener noreferrer";
    link.dataset.ctaDestination = product.key; link.dataset.ctaPosition = "diagnosis_class";
    link.textContent = `『${product.title}』を読む（${sale}）`;
    const guide = document.createElement("p"); guide.className = "note-guide-link";
    guide.innerHTML = '他の症状に合う記事は<a href="/note-guide/">有料note購入ガイド</a>で比べられます。';
    body.append(link); box.append(head, body, guide);
    document.getElementById("class-check-result").append(box);
  }
  const wrapper=document.getElementById("class-check-result"); wrapper.hidden=false; wrapper.scrollIntoView({behavior:"smooth",block:"start"});
});
