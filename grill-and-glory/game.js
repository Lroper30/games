const SAVE_KEY = "grillAndGlorySaveV1";

const upgrades = [
  { id:"tongs", name:"Neon Tongs", icon:"✦", base:15, growth:1.55, per:1, desc:"+1 burger / click" },
  { id:"griddle", name:"Hot Griddle", icon:"▦", base:100, growth:1.58, per:4, desc:"+4 burgers / sec" },
  { id:"bun", name:"Bun Bot", icon:"⚙", base:550, growth:1.62, per:20, desc:"+20 burgers / sec" },
  { id:"truck", name:"Street Truck", icon:"♞", base:3000, growth:1.65, per:90, desc:"+90 burgers / sec" },
  { id:"franchise", name:"Franchise", icon:"★", base:18000, growth:1.68, per:550, desc:"+550 burgers / sec" },
  { id:"megalab", name:"Meat Lab", icon:"⬡", base:110000, growth:1.72, per:3200, desc:"+3.2K burgers / sec" },
  { id:"drivein", name:"Skyline Drive-In", icon:"◉", base:700000, growth:1.74, per:15000, desc:"+15K burgers / sec" },
  { id:"orbit", name:"Orbiting Grill", icon:"☾", base:5000000, growth:1.78, per:120000, desc:"+120K burgers / sec" },
  { id:"clone", name:"Burger Clone Lab", icon:"♧", base:40000000, growth:1.82, per:900000, desc:"+900K burgers / sec" }
];

const missions = [
  { name:"THE DAILY RUSH", target:100, reward:500, key:"rush" },
  { name:"THE GRAND STACK", target:1000, reward:5000, key:"stack" },
  { name:"THE NIGHT SHIFT", target:10000, reward:25000, key:"night" }
];

let state = {
  burgers: 0, lifetime: 0, crowns: 0, shop: {}, mission: 0,
  missionClaimed: false, combo: 0, bestCombo: 0, sound: true,
  boostUntil: 0, lastSave: Date.now()
};

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved) state = { ...state, ...saved };
} catch (_) {}

const $ = id => document.getElementById(id);
let toastTimer;
let shopSignature = "";

function cost(upgrade) {
  return Math.floor(upgrade.base * Math.pow(upgrade.growth, state.shop[upgrade.id] || 0));
}

function clickPower() {
  const tongs = state.shop.tongs || 0;
  return (1 + tongs) * (1 + state.crowns * 0.25);
}

function perSecond() {
  let total = 0;
  upgrades.forEach(upgrade => {
    if (upgrade.id !== "tongs") total += (state.shop[upgrade.id] || 0) * upgrade.per;
  });
  total *= 1 + state.crowns * 0.25;
  if (Date.now() < state.boostUntil) total *= 5;
  return total;
}

function format(n) {
  if (n < 1000) return Math.floor(n).toLocaleString();
  const units = ["K","M","B","T","Q"];
  let u = -1;
  while (n >= 1000 && u < units.length - 1) { n /= 1000; u++; }
  return `${n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)}${units[u]}`;
}

function playTone(freq = 180, duration = 0.05) {
  if (!state.sound) return;
  try {
    const ctx = playTone.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1800);
}

function addFeed(message, icon = "🍔") {
  const item = document.createElement("div");
  item.className = "feed-item";
  item.innerHTML = `<i>${icon}</i><span>${message}</span>`;
  $("feedList").prepend(item);
  while ($("feedList").children.length > 7) $("feedList").lastChild.remove();
}

function particles(x, y, count = 7) {
  for (let i = 0; i < count; i++) {
    const p = document.createElement("span");
    p.className = "particle";
    p.textContent = ["★","●","◆","✦"][i % 4];
    p.style.left = `${x}px`; p.style.top = `${y}px`;
    p.style.color = i % 2 ? "#ef6a35" : "#ffc928";
    p.style.setProperty("--dx", `${(Math.random() - .5) * 150}px`);
    p.style.setProperty("--dy", `${-30 - Math.random() * 120}px`);
    $("particles").appendChild(p);
    setTimeout(() => p.remove(), 850);
  }
}

function renderShop() {
  const signature = upgrades.map(upgrade => {
    const level = state.shop[upgrade.id] || 0;
    return `${upgrade.id}:${level}:${cost(upgrade)}:${state.burgers >= cost(upgrade)}`;
  }).join("|");
  if (signature === shopSignature) return;
  shopSignature = signature;
  $("shop").innerHTML = upgrades.map(upgrade => {
    const level = state.shop[upgrade.id] || 0;
    const price = cost(upgrade);
    const affordable = state.burgers >= price;
    return `<div class="shop-item ${affordable ? "affordable" : "locked"}" data-upgrade="${upgrade.id}">
      <div class="item-icon">${upgrade.icon}</div>
      <div class="item-info"><strong>${upgrade.name}</strong><small>${upgrade.desc} · LV ${level}</small></div>
      <button class="buy-btn" data-buy="${upgrade.id}" ${affordable ? "" : "disabled"}>${format(price)}<span>BURGERS</span></button>
    </div>`;
  }).join("");
}

function playUpgradeAnimation(upgrade) {
  const card = document.querySelector(`[data-upgrade="${upgrade.id}"]`);
  const icon = card?.querySelector(".item-icon");
  if (card && icon) {
    card.classList.remove("just-upgraded");
    icon.classList.remove(`upgrade-${upgrade.id}`);
    void card.offsetWidth;
    card.classList.add("just-upgraded");
    icon.classList.add(`upgrade-${upgrade.id}`);
    setTimeout(() => {
      card.classList.remove("just-upgraded");
      icon.classList.remove(`upgrade-${upgrade.id}`);
    }, 900);
  }
  const splash = $("upgradeSplash");
  splash.innerHTML = "";
  splash.append(document.createTextNode(`${upgrade.icon} `));
  const label = document.createElement("strong");
  label.textContent = `${upgrade.name} ${state.shop[upgrade.id] === 1 ? "UNLOCKED!" : "UPGRADED!"}`;
  splash.append(label);
  splash.classList.remove("show");
  void splash.offsetWidth;
  splash.classList.add("show");
  setTimeout(() => splash.classList.remove("show"), 1500);
  const rect = $("burgerBtn").getBoundingClientRect();
  particles(rect.left + rect.width / 2, rect.top + rect.height / 2, 12);
  playTone(300, .12);
}

function render() {
  $("burgerCount").textContent = format(state.burgers);
  $("runCount").textContent = format(state.lifetime);
  $("perSecond").textContent = format(perSecond());
  $("clickValue").textContent = `+${format(clickPower())}`;
  $("bestCombo").textContent = `${state.bestCombo}×`;
  $("level").textContent = 1 + Math.floor(state.lifetime / 500);
  $("crownCount").textContent = `${state.crowns} Crowns`;

  const mission = missions[state.mission % missions.length];
  const progress = Math.min(state.lifetime, mission.target);
  $("missionName").textContent = mission.name;
  $("missionReward").textContent = `+${format(mission.reward)} B`;
  $("missionText").textContent = state.missionClaimed ? "Mission complete!" : mission.target >= 10000 ? "Serve 10,000 lifetime burgers" : mission.target >= 1000 ? "Serve 1,000 lifetime burgers" : "Serve 100 lifetime burgers";
  $("missionValue").textContent = `${format(progress)} / ${format(mission.target)}`;
  $("missionFill").style.width = `${progress / mission.target * 100}%`;

  const nextPrestige = Math.pow(50, state.crowns + 1);
  $("prestigeNeed").textContent = state.lifetime >= nextPrestige ? "CLAIM CROWN" : `Need ${format(nextPrestige)}`;
  $("prestigeBtn").disabled = state.lifetime < nextPrestige;

  $("soundIcon").textContent = state.sound ? "♪" : "×";
  const heat = 1 + Math.min(4, Math.floor(perSecond() / 100));
  document.querySelectorAll("#heatPips i").forEach((pip,i) => pip.style.opacity = i < heat ? "1" : ".18");
  renderShop();
}

function grill(event) {
  const amount = clickPower();
  state.burgers += amount;
  state.lifetime += amount;
  state.combo++;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  if (state.combo > 1 && state.combo % 25 === 0) addFeed(`${state.combo} burger combo!`, "⚡");
  playTone(160 + Math.min(state.combo, 40) * 3);
  const rect = $("burgerBtn").getBoundingClientRect();
  particles(event ? event.clientX : rect.left + rect.width / 2, event ? event.clientY : rect.top + 100, 5);
  render();
}

$("burgerBtn").addEventListener("click", grill);
$("shop").addEventListener("click", event => {
  const button = event.target.closest("[data-buy]");
  if (!button) return;
  const upgrade = upgrades.find(item => item.id === button.dataset.buy);
  const price = cost(upgrade);
  if (state.burgers < price) return;
  state.burgers -= price;
  state.shop[upgrade.id] = (state.shop[upgrade.id] || 0) + 1;
  addFeed(`${upgrade.name} joined the kitchen`, upgrade.icon);
  toast(`${upgrade.name} upgraded`);
  render();
  playUpgradeAnimation(upgrade);
});

$("goldenBtn").addEventListener("click", () => {
  state.boostUntil = Date.now() + 30000;
  $("goldenBtn").hidden = true;
  toast("Kitchen power: ×5 production!");
  addFeed("Golden Cheese activated!", "★");
  playTone(520, .15);
});

$("prestigeBtn").addEventListener("click", () => {
  const nextPrestige = Math.pow(50, state.crowns + 1);
  if (state.lifetime < nextPrestige) return;
  state.crowns++;
  state.burgers = 0;
  state.lifetime = 0;
  state.shop = {};
  state.mission = 0;
  state.missionClaimed = false;
  toast("A new Crown has been claimed!");
  addFeed("Empire crowned and rebuilt", "♛");
  render();
});

$("soundBtn").addEventListener("click", () => { state.sound = !state.sound; render(); });
$("resetBtn").addEventListener("click", () => {
  if (!confirm("Reset all Grill & Glory progress?")) return;
  localStorage.removeItem(SAVE_KEY);
  location.reload();
});

let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = (now - last) / 1000;
  last = now;
  const gain = perSecond() * dt;
  if (gain > 0) {
    state.burgers += gain;
    state.lifetime += gain;
  }
  state.combo = 0;

  const mission = missions[state.mission % missions.length];
  if (!state.missionClaimed && state.lifetime >= mission.target) {
    state.burgers += mission.reward;
    state.lifetime += mission.reward;
    state.missionClaimed = true;
    toast(`Mission complete! +${format(mission.reward)} burgers`);
    addFeed(`${mission.name} completed`, "✓");
    setTimeout(() => {
      state.mission = (state.mission + 1) % missions.length;
      state.missionClaimed = false;
      toast(`New shift: ${missions[state.mission].name}`);
      render();
    }, 2200);
  }

  const boostLeft = Math.max(0, state.boostUntil - now);
  $("boostFill").style.width = `${boostLeft / 30000 * 100}%`;
  $("boostLabel").textContent = boostLeft ? "BOOST" : "BOOST";
  render();
}, 100);

setInterval(() => {
  if ($("goldenBtn").hidden && Date.now() >= state.boostUntil) {
    $("goldenBtn").hidden = false;
  }
}, 45000);

setInterval(() => {
  state.lastSave = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}, 2000);

window.addEventListener("beforeunload", () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
});

const savedAt = state.lastSave || Date.now();
const offlineSeconds = Math.min(4 * 60 * 60, Math.max(0, (Date.now() - savedAt) / 1000));
const offlineGain = perSecond() * offlineSeconds;
if (offlineGain >= 1) {
  state.burgers += offlineGain;
  state.lifetime += offlineGain;
  setTimeout(() => toast(`Welcome back: +${format(offlineGain)} burgers`), 500);
}

addFeed("The kitchen is open", "🔥");
render();
