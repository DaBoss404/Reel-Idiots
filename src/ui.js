// HUD + menus (plain DOM)
import { FISH, FISH_BY_ID, ISLANDS, GEAR, GEAR_BY_ID, RARITIES, VARIANTS, BIRDS, fmtMoney, fmtKg, fishLength, petIncome, dexKey, PET_INCOME_INTERVAL } from './data.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fishName(f) {
  const sp = FISH_BY_ID[f.sp];
  const v = VARIANTS[f.variant].name;
  return `${v ? `<span class="v-${f.variant}">${v}</span> ` : ''}${esc(sp.name)}`;
}
function rarityTag(sp) {
  const r = RARITIES[sp.rarity];
  return `<span class="rtag" style="background:${r.color}">${r.name}</span>`;
}

export class UI {
  constructor(game) {
    this.g = game;
    this.BIRDS = BIRDS;
    this.current = null;
    this.toastT = null;
    $('hud').classList.remove('hidden');
    $('panel').addEventListener('click', (e) => this.onPanelClick(e));
    $('chatin').addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const v = e.target.value.trim();
        if (v === '2012') { e.target.value = ''; this.closeChat(); this.g.openCheats(); return; }
        if (v) this.g.net.toHost({ t: 'chat', text: v });
        e.target.value = '';
        this.closeChat();
      } else if (e.key === 'Escape') this.closeChat();
    });
    $('chatin').addEventListener('blur', () => setTimeout(() => { if (this.chatOpen && this.g.mobile) this.closeChat(); }, 50));
    $('lockmsg').addEventListener('click', () => this.g.canvas.click());
    this.lockChanged(false);
  }

  // ------------------------------------------------------------ HUD basics
  refreshAll() {
    const g = this.g;
    $('wallet').innerHTML = `<span class="coin">🪙</span> ${fmtMoney(g.w.money)} <small>team wallet</small>`;
    $('storage').innerHTML = `🐟 ${g.profile.inv.length}/${g.storageMax()} fish · 🐠 ${g.profile.pets.length}/${g.petMax()} in tank`;
    $('gearline').innerHTML = ['rod', 'reel', 'bait', 'lure'].map((c) => esc(g.gear(c).name)).join(' · ');
    this.refreshPlayers();
    if (this.current) this.render(this.current);
  }
  refreshPlayers() {
    const g = this.g;
    const rows = [`<div><span class="dot" style="background:${g.profile.color}"></span>${esc(g.profile.name)} (you)</div>`];
    for (const r of g.remotes.values()) rows.push(`<div><span class="dot" style="background:${r.color}"></span>${esc(r.name)}</div>`);
    $('players').innerHTML = `<div class="ptitle">Crew ${rows.length}/4</div>` + rows.join('');
    $('room').innerHTML = g.code ? `Room code: <b>${g.code}</b> <button id="copylink">Copy invite link</button>` : (g.net.isHost ? `<span class="muted">Offline / solo${g.net.onlineError ? ' — ' + esc(g.net.onlineError) : ''}</span>` : '');
    const cl = $('copylink');
    if (cl) cl.onclick = (e) => { e.stopPropagation(); navigator.clipboard?.writeText(`${location.origin}${location.pathname}?join=${g.code}`); this.toast('Invite link copied!'); };
  }
  setIsland(def) { $('island-name').textContent = '📍 ' + def.name; }

  toast(text) {
    const t = $('toast');
    t.innerHTML = text; t.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => t.classList.remove('show'), 3200);
  }
  feed(text, color = '#fff', html = false) {
    const d = document.createElement('div');
    d.className = 'feedline';
    d.style.color = color;
    if (html) d.innerHTML = text; else d.textContent = text;
    $('feed').appendChild(d);
    while ($('feed').children.length > 7) $('feed').firstChild.remove();
    setTimeout(() => d.classList.add('fade'), 9000);
    setTimeout(() => d.remove(), 10500);
  }
  prompt(text) { const p = $('prompt'); if (p._t !== text) { p._t = text; p.textContent = text || ''; p.style.display = text ? 'block' : 'none'; } }
  hint(s) {
    const map = {
      idle: 'Hold <b>Left Click</b> to charge a cast · <b>E</b> interact · <b>I</b> bag · <b>J</b> fishdex · <b>Tab</b> leaderboard · <b>F</b> show off · <b>T</b> chat',
      charge: 'Release to cast!',
      fly: '',
      water: 'Waiting for a bite... watch the bobber! (Click to reel in)',
      bite: '<b class="big">CLICK NOW!</b>',
      reel: 'Beat each challenge to reel the fish closer · Mess up and you lose a try ❤️',
    };
    if (this.g.mobile) Object.assign(map, {
      idle: 'Hold <b>🎣</b> to charge a cast · Left thumb moves · Drag right side to look',
      water: 'Waiting for a bite... watch the bobber! (Tap 🎣 to reel in)',
      bite: '<b class="big">TAP NOW!</b>',
      reel: 'Tap anywhere for click challenges · use the arrows for combos',
    });
    const h = this.g.pendingCatch ? '' : (map[s] ?? '');
    const el = $('hint');
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  power(p) {
    const el = $('power');
    if (p == null) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.firstElementChild.style.width = (p * 100).toFixed(0) + '%';
  }
  danger(level, sp, secs) {
    const el = $('danger');
    if (level == null) { el.style.display = 'none'; $('hud').style.boxShadow = ''; return; }
    el.style.display = 'block';
    el.innerHTML = `🦈 ${esc(sp.name)} is coming! <b>${Math.ceil(secs)}s</b> — get out of the water!<div class="dbar"><div style="width:${(level * 100).toFixed(0)}%"></div></div>`;
    $('hud').style.boxShadow = `inset 0 0 ${40 + level * 160}px rgba(200,0,0,${0.2 + level * 0.6})`;
  }
  chomp(sp) {
    const el = $('chomp');
    el.querySelector('small').textContent = `You were eaten by the ${sp.name}!`;
    el.classList.add('show');
    setTimeout(() => { el.classList.remove('show'); $('hud').style.boxShadow = ''; }, 2200);
  }
  bite(on) { $('bite').classList.toggle('show', on); }
  petPop(n) {
    const d = document.createElement('div');
    d.className = 'petpop'; d.textContent = `🐠 +${fmtMoney(n)}`;
    $('hud').appendChild(d);
    setTimeout(() => d.remove(), 1600);
  }

  reel(c, sp) {
    const el = $('reel');
    if (!c) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const name = c.disguise ? `??? (looks like a ${esc(c.disguise.name)})` : esc(sp.name);
    const r = RARITIES[sp.rarity];
    const hearts = '❤️'.repeat(c.lives) + '🖤'.repeat(Math.max(0, c.maxLives - c.lives));
    const pips = Array.from({ length: c.stages }, (_, i) => `<span class="${i < c.stage ? 'done' : i === c.stage ? 'cur' : ''}"></span>`).join('');
    let body;
    if (c.ch) {
      const t = !this.g.mobile ? c.ch.title : c.ch.title.replace('Click or Space', 'Tap').replace('Hold click', 'Hold your finger down').replace('Click', 'Tap').replace('Type the combo! (WASD or arrow keys)', 'Tap the combo with the arrows!').replace('Press the', 'Tap the');
      body = `<div class="ch-title">${t}</div>${c.ch.html()}`;
    }
    else body = `<div class="ch-msg ${c.msg.startsWith('The fish') ? 'bad' : ''}">${esc(c.msg)}</div>`;
    el.className = c.shake > 0 ? 'shake' : '';
    el.innerHTML = `
      <div class="reel-top"><div class="reel-name">${name} <span class="rtag" style="background:${c.disguise ? '#ccc' : r.color}">${c.disguise ? '???' : r.name}</span></div><div class="lives" title="Tries left">${hearts}</div></div>
      <div class="pips">${pips}<small>${c.D.toFixed(1)} m</small></div>
      <div class="ch">${body}</div>`;
  }

  catchCard(f, sp, disguise) {
    const el = $('catch');
    if (!f) { el.style.display = 'none'; return; }
    const r = RARITIES[sp.rarity];
    const L = fishLength(sp, f.kg);
    el.style.display = 'block';
    el.style.borderColor = f.variant === 'golden' ? '#ffd23f' : r.color;
    el.innerHTML = `
      ${disguise ? `<div class="mimic">WAIT... it was a <b>MIMIC OCTOPUS</b> pretending to be a ${esc(disguise.name)}!</div>` : ''}
      <div class="ctitle">${f.variant !== 'normal' ? '✨ ' : ''}${fishName(f)}</div>
      <div>${rarityTag(sp)} ${f.variant !== 'normal' ? `<span class="rtag v-${f.variant}-bg">${VARIANTS[f.variant].name} x${VARIANTS[f.variant].mult}</span>` : ''}</div>
      <div class="cstats"><div><b>${fmtKg(f.kg)}</b><small>weight</small></div><div><b>${L.toFixed(2)} m</b><small>length</small></div><div><b>${fmtMoney(f.value)}</b><small>value</small></div></div>
      <div class="cdesc">"${esc(sp.desc)}"</div>
      <div class="cbtns">
        <button data-act="catch" data-v="keep"><b>E</b> Keep</button>
        <button data-act="catch" data-v="release"><b>Q</b> Release</button>
        <button data-act="catch" data-v="pet" class="petbtn"><b>G</b> Put in Fish Tank (+${fmtMoney(petIncome(f))}/${PET_INCOME_INTERVAL}s) · ${this.g.profile.pets.length}/${this.g.petMax()}</button>
      </div>`;
    el.onclick = (e) => this.onPanelClick(e);
  }

  // ------------------------------------------------------------ pointer lock
  lockChanged(locked) {
    $('lockmsg').style.display = !locked && !this.current && !this.chatOpen ? 'flex' : 'none';
    $('crosshair').style.display = locked ? 'block' : 'none';
  }
  menuOpen() { return !!this.current; }
  chatFocused() { return !!this.chatOpen; }
  openChat() {
    this.chatOpen = true;
    document.exitPointerLock?.();
    $('chat').style.display = 'block';
    setTimeout(() => $('chatin').focus(), 0);
  }
  closeChat() {
    this.chatOpen = false;
    $('chat').style.display = 'none';
    $('chatin').blur();
    this.g.canvas.requestPointerLock?.();
  }

  fade(cb) {
    const f = $('fader');
    f.classList.add('on');
    setTimeout(() => { cb(); setTimeout(() => f.classList.remove('on'), 150); }, 600);
  }

  fatal(msg) {
    $('fatal').style.display = 'flex';
    $('fatal-msg').textContent = msg;
  }

  // ------------------------------------------------------------ panels
  open(type) {
    this.current = type;
    document.exitPointerLock?.();
    $('panel').classList.remove('hidden');
    this.render(type);
    this.lockChanged(false);
  }
  toggle(type) { if (this.current === type) this.closeAll(); else this.open(type); }
  closeAll() {
    if (!this.current) return;
    this.current = null;
    $('panel').classList.add('hidden');
    this.g.canvas.requestPointerLock?.();
    this.lockChanged(this.g.locked());
  }

  bestBird(f) { return BIRDS.pelican.price(f) >= BIRDS.seagull.price(f) ? 'pelican' : 'seagull'; }

  render(type) {
    const g = this.g;
    let h = '';
    const head = (title, sub) => `<div class="phead"><div><h2>${title}</h2>${sub ? `<div class="psub">${sub}</div>` : ''}</div><button data-act="close" class="xbtn">✕</button></div>`;
    const wallet = `<div class="pwallet">🪙 Team wallet: <b>${fmtMoney(g.w.money)}</b></div>`;
    if (type === 'shop') {
      const tab = this.shopTab || 'rod';
      h += head('🦀 Clawdia\'s Tackle Shop', 'Money is shared by the whole crew, but gear you buy is <b>only for you</b> — your friends have to buy their own!') + wallet;
      h += `<div class="tabs">${Object.entries(GEAR).map(([k, c]) => `<button data-act="tab" data-v="${k}" class="${k === tab ? 'on' : ''}">${c.label}</button>`).join('')}</div>`;
      h += `<div class="psub">${GEAR[tab].note}</div><div class="grid">`;
      for (const it of GEAR[tab].items) {
        const owned = g.has(it.id);
        const eq = !GEAR[tab].toggles && g.profile.eq[tab] === it.id;
        const stats = [];
        if (it.power) stats.push(`Strength ${it.power}x`, `Cast ${it.cast}m`);
        if (it.speed) stats.push(`Reel speed ${it.speed}x`);
        if (it.bite) stats.push(`Bite speed ${it.bite}x`, `Rarity +${Math.round(it.rare * 100)}%`);
        if (it.luck != null) stats.push(`Luck +${Math.round(it.luck * 100)}%`);
        if (it.slots) stats.push(`${it.slots} slots`);
        let btn;
        if (eq) btn = `<button disabled class="eq">Equipped</button>`;
        else if (owned && GEAR[tab].toggles) btn = `<button disabled class="eq">Owned ✓</button>`;
        else if (owned) btn = `<button data-act="equip" data-v="${it.id}">Equip</button>`;
        else btn = `<button data-act="buy" data-v="${it.id}" class="${g.w.money >= it.price ? 'buy' : 'cant'}">Buy ${fmtMoney(it.price)}</button>`;
        h += `<div class="card ${eq ? 'cur' : ''}"><div class="cname">${esc(it.name)}</div><div class="cd">${esc(it.desc)}</div><div class="cst">${stats.join(' · ')}</div>${btn}</div>`;
      }
      h += '</div>';
    } else if (type === 'market') {
      h += head('🐦 The Bird Market', 'Pelican Pete and Gary the Gull buy your fish. Money goes to the team wallet.') + wallet;
      h += `<div class="birds"><div class="bird"><div class="bn">🦤 ${BIRDS.pelican.name}</div><div class="bl">"${BIRDS.pelican.line}"</div></div><div class="bird"><div class="bn">🐦 ${BIRDS.seagull.name}</div><div class="bl">"${BIRDS.seagull.line}"</div></div></div>`;
      if (!g.profile.inv.length) h += `<div class="empty">Your storage is empty. Go catch something!</div>`;
      else {
        const total = g.profile.inv.reduce((s, f) => s + BIRDS[this.bestBird(f)].price(f), 0);
        h += `<button data-act="sellall" class="big buy">Sell everything (best prices) — ${fmtMoney(total)}</button><div class="list">`;
        for (const f of [...g.profile.inv].sort((a, b) => b.value - a.value)) {
          const sp = FISH_BY_ID[f.sp];
          const pp = BIRDS.pelican.price(f), sg = BIRDS.seagull.price(f);
          h += `<div class="row"><div class="rn">${fishName(f)} ${rarityTag(sp)} <small>${fmtKg(f.kg)}</small></div>
            <button data-act="sell" data-v="${f.uid}" data-b="pelican" class="${pp >= sg ? 'buy' : ''}">🦤 ${fmtMoney(pp)}</button>
            <button data-act="sell" data-v="${f.uid}" data-b="seagull" class="${sg > pp ? 'buy' : ''}">🐦 ${fmtMoney(sg)}</button></div>`;
        }
        h += '</div>';
      }
    } else if (type === 'ferry') {
      h += head('⛴️ Island Ferry', 'Unlock new islands <b>together</b> with the team wallet. Once unlocked, everyone can sail there.') + wallet;
      h += '<div class="grid">';
      for (const isl of ISLANDS) {
        const un = g.w.unlocked.includes(isl.id);
        const here = g.island.def.id === isl.id;
        const species = FISH.filter((f) => f.island === isl.id).length;
        let btn;
        if (here) btn = `<button disabled class="eq">You are here</button>`;
        else if (un) btn = `<button data-act="sail" data-v="${isl.id}" class="buy">Sail there</button>`;
        else btn = `<button data-act="unlock" data-v="${isl.id}" class="${g.w.money >= isl.cost ? 'buy' : 'cant'}">Unlock for team ${fmtMoney(isl.cost)}</button>`;
        h += `<div class="card ${here ? 'cur' : ''}"><div class="cname">${un ? '' : '🔒 '}${esc(isl.name)}</div><div class="cd">${esc(isl.blurb)}</div><div class="cst">${species} species</div>${btn}</div>`;
      }
      h += '</div>';
    } else if (type === 'cheats') {
      h += head('😎 Secret Cheat Menu', 'Shhh... you typed 2012. Money cheats go into the team wallet.') + wallet;
      const btn = (act, label, cls = 'buy') => `<button data-act="cheat" data-v="${act}" class="${cls}">${label}</button>`;
      h += `<h3>Money</h3><div class="cheatrow">${btn('m1k', '+$1,000')}${btn('m10k', '+$10,000')}${btn('m1m', '+$1,000,000')}</div>`;
      h += `<h3>Gear</h3><div class="cheatrow">${btn('lures', 'All Lucky Lures')}${btn('bait', 'All Bait')}${btn('gear', 'Unlock ALL gear (best equipped)')}</div>`;
      h += `<h3>World</h3><div class="cheatrow">${btn('islands', 'Unlock all islands')}${btn('goldtank', 'Fill tank with Golden fish')}</div>`;
      h += `<h3>Next catch</h3><div class="cheatrow">${btn('mythic', `Next bite is the ${esc(g.islandMythic().name)}`)}${btn('shiny', 'Next catch is Shiny')}${btn('golden', 'Next catch is Golden')}</div>`;
    } else if (type === 'tank') {
      const inc = g.profile.pets.reduce((t, f) => t + petIncome(f), 0);
      h += head('🐠 Your Fish Tank', `${g.profile.pets.length}/${g.petMax()} fish · earning <b>${fmtMoney(inc)}</b> every ${PET_INCOME_INTERVAL}s for the team${g.has('petbowl') ? '' : ' · buy the <b>Giant Fish Tank</b> at the shop for 10 slots'}`) + wallet;
      h += `<div class="psub">Any fish can live here! Your tank fish swim in the tank on every island (with your crew's fish too). Bigger, rarer, Shiny and Golden fish earn more.</div>`;
      h += `<h3>In the tank</h3>`;
      if (!g.profile.pets.length) h += `<div class="empty">Your tank is empty. Add a fish from your bag below!</div>`;
      else {
        h += '<div class="list">';
        for (const f of g.profile.pets) h += `<div class="row"><div class="rn">🐠 ${fishName(f)} ${rarityTag(FISH_BY_ID[f.sp])} <small>${fmtKg(f.kg)} · +${fmtMoney(petIncome(f))}/${PET_INCOME_INTERVAL}s</small></div><button data-act="unpet" data-v="${f.uid}">Take out</button></div>`;
        h += '</div>';
      }
      h += `<h3>From your bag</h3>`;
      if (!g.profile.inv.length) h += `<div class="empty">Your bag is empty. Go catch something!</div>`;
      else {
        h += '<div class="list">';
        for (const f of [...g.profile.inv].sort((a, b) => b.value - a.value)) h += `<div class="row"><div class="rn">${fishName(f)} ${rarityTag(FISH_BY_ID[f.sp])} <small>${fmtKg(f.kg)} · would earn +${fmtMoney(petIncome(f))}/${PET_INCOME_INTERVAL}s</small></div><button data-act="topet" data-v="${f.uid}" class="${g.profile.pets.length < g.petMax() ? 'buy' : 'cant'}">Put in tank</button></div>`;
        h += '</div>';
      }
    } else if (type === 'inv') {
      h += head('🎒 Your Bag', `Storage: ${g.profile.inv.length}/${g.storageMax()} · Fish Tank: ${g.profile.pets.length}/${g.petMax()}`) + wallet;
      h += `<div class="psub">Tip: any fish can go in your <b>Fish Tank</b> (there's one on every island). Tank fish earn the team money every ${PET_INCOME_INTERVAL}s — and rare, Shiny and Golden fish earn the most!</div>`;
      h += `<h3>Fish</h3>`;
      if (!g.profile.inv.length) h += `<div class="empty">Empty. The fish are laughing at you.</div>`;
      else {
        h += '<div class="list">';
        for (const f of [...g.profile.inv].sort((a, b) => b.value - a.value)) {
          const sp = FISH_BY_ID[f.sp];
          h += `<div class="row"><div class="rn">${fishName(f)} ${rarityTag(sp)} <small>${fmtKg(f.kg)} · ${fmtMoney(f.value)}</small></div>
          <button data-act="topet" data-v="${f.uid}">To tank</button>
          <button data-act="release" data-v="${f.uid}">Release</button></div>`;
        }
        h += '</div>';
      }
      h += `<h3>Your gear</h3><div class="psub">${['rod', 'reel', 'bait', 'lure', 'storage'].map((c) => `${GEAR[c].label}: <b>${esc(g.gear(c).name)}</b>`).join(' · ')}<br>${GEAR.gear.items.filter((i) => g.has(i.id)).map((i) => esc(i.name)).join(' · ') || 'No equipment yet'}</div>`;
    } else if (type === 'dex') {
      const keys = [...new Set(FISH.map(dexKey))];
      const found = keys.filter((k) => g.w.dex[k]).length;
      h += head(`📖 Team Fishdex — ${found}/${keys.length}`, 'Shared by the whole crew. Discover every species!');
      for (const isl of ISLANDS) {
        h += `<h3>${esc(isl.name)} ${g.w.unlocked.includes(isl.id) ? '' : '🔒'}</h3><div class="grid dex">`;
        const seen = new Set();
        for (const sp of FISH.filter((f) => f.island === isl.id)) {
          const k = dexKey(sp);
          if (seen.has(k)) continue; seen.add(k);
          const d = g.w.dex[k];
          if (d) h += `<div class="card"><div class="cname">${esc(sp.name)}</div>${rarityTag(sp)}<div class="cd">"${esc(sp.desc)}"</div><div class="cst">Best: ${fmtKg(d.best)} · Caught ${d.count}x<br>First by ${esc(d.by)}${d.variants.length ? ' · ✨ ' + d.variants.join(', ') : ''}</div></div>`;
          else h += `<div class="card unknown"><div class="cname">???</div>${rarityTag(sp)}<div class="cd">Not discovered yet.</div></div>`;
        }
        h += '</div>';
      }
    } else if (type === 'board') {
      h += head('🏆 Leaderboard', 'Biggest fish and most valuable catches (all time)');
      const rows = Object.values(g.w.board);
      const cell = (x, val) => (x ? `${VARIANTS[x.variant].name} ${esc(FISH_BY_ID[x.sp].name)} <b>${val}</b>` : '—');
      const table = (title, sorted, fn) => `<h3>${title}</h3><table><tr><th>#</th><th>Player</th><th>Catch</th></tr>${sorted.map((r, i) => `<tr><td>${['🥇', '🥈', '🥉'][i] || i + 1}</td><td style="color:${r.color}">${esc(r.name)}</td><td>${fn(r)}</td></tr>`).join('')}</table>`;
      h += table('Biggest Fish', [...rows].sort((a, b) => (b.biggest?.kg || 0) - (a.biggest?.kg || 0)), (r) => cell(r.biggest, r.biggest ? fmtKg(r.biggest.kg) : ''));
      h += table('Most Valuable Catch', [...rows].sort((a, b) => (b.best?.value || 0) - (a.best?.value || 0)), (r) => cell(r.best, r.best ? fmtMoney(r.best.value) : ''));
      h += table('Total Earned for the Team', [...rows].sort((a, b) => b.earned - a.earned), (r) => `<b>${fmtMoney(r.earned)}</b> · ${r.caught} fish caught`);
    }
    $('panel-inner').innerHTML = h;
  }

  onPanelClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const g = this.g, v = b.dataset.v;
    switch (b.dataset.act) {
      case 'close': this.closeAll(); break;
      case 'cheat': g.cheat(v); break;
      case 'tab': this.shopTab = v; this.render('shop'); break;
      case 'buy': g.buy(v); break;
      case 'equip': g.equip(v); break;
      case 'sell': g.sell([+v], b.dataset.b); break;
      case 'sellall': g.sell(g.profile.inv.map((f) => f.uid)); break;
      case 'sail': this.closeAll(); g.travel(v); break;
      case 'unlock': g.net.toHost({ t: 'unlock', isl: v }); break;
      case 'catch': g.resolveCatch(v); break;
      case 'release': { const i = g.profile.inv.findIndex((f) => f.uid === +v); if (i >= 0) g.profile.inv.splice(i, 1); g.saveProfile(); this.refreshAll(); break; }
      case 'topet': {
        if (g.profile.pets.length >= g.petMax()) { this.toast(`Your fish tank is full (${g.petMax()} max)!`); break; }
        const i = g.profile.inv.findIndex((f) => f.uid === +v);
        if (i >= 0) g.profile.pets.push(...g.profile.inv.splice(i, 1));
        g.saveProfile(); this.refreshAll(); break;
      }
      case 'unpet': {
        if (g.profile.inv.length >= g.storageMax()) { this.toast('Storage full!'); break; }
        const i = g.profile.pets.findIndex((f) => f.uid === +v);
        if (i >= 0) g.profile.inv.push(...g.profile.pets.splice(i, 1));
        g.saveProfile(); this.refreshAll(); break;
      }
    }
  }
}
