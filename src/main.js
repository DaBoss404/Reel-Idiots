import './style.css';
import { Net } from './net.js';
import { Game, loadProfile } from './game.js';
import { initAudio } from './audio.js';
import { mobilePref, setMobilePref } from './touch.js';

const $ = (id) => document.getElementById(id);
const COLORS = ['#ff6b6b', '#4fb3ff', '#ffd23f', '#6ee07a', '#c86bff', '#ff9a2f', '#ff6bd6', '#3fe0d0'];
const NAMES = ['Captain Noodle', 'Sir Reelsalot', 'Bait Lord', 'Gill Bates', 'Cod Father', 'Hook Hogan', 'Lil Guppy', 'Tuna Turner'];

const profile = loadProfile();
if (!profile.name) profile.name = NAMES[Math.floor(Math.random() * NAMES.length)];
$('lname').value = profile.name;

function drawColors() {
  $('lcolors').innerHTML = COLORS.map((c) => `<button class="sw ${c === profile.color ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="color ${c}"></button>`).join('');
}
drawColors();
$('lcolors').addEventListener('click', (e) => { const c = e.target.dataset.c; if (c) { profile.color = c; drawColors(); } });

$('lmobile').checked = mobilePref();
$('lmobile').onchange = (e) => setMobilePref(e.target.checked);

const q = new URLSearchParams(location.search);
if (q.get('join')) $('lcode').value = q.get('join').toUpperCase();

const status = (t, err) => { $('lstatus').textContent = t; $('lstatus').className = err ? 'err' : ''; };
const busy = (b) => document.querySelectorAll('#lobby button').forEach((x) => (x.disabled = b));

function prof() {
  profile.name = ($('lname').value.trim() || 'Fisher').slice(0, 14);
  try { localStorage.setItem('reelidiots_profile_v1', JSON.stringify(profile)); } catch {}
  return { name: profile.name, color: profile.color };
}

function start(net, welcome) {
  $('lobby').remove();
  if (mobilePref()) {
    // go fullscreen + landscape where the browser allows it (Android); iOS just ignores this
    document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }
  new Game(net, welcome, profile);
}

async function host(solo) {
  initAudio();
  busy(true);
  status(solo ? 'Loading island...' : 'Creating a room...');
  const net = new Net();
  await net.startHost(prof(), solo);
  if (!solo && !net.online) status('Could not reach the matchmaking server, starting offline. (' + net.onlineError + ')', true);
  // the host world sends us our welcome
  net.onMessage = (m) => { if (m.t === 'welcome') start(net, m); };
}

$('lhost').onclick = () => host(false);
$('lsolo').onclick = () => host(true);
$('ljoin').onclick = async () => {
  const code = $('lcode').value.trim().toUpperCase();
  if (code.length < 5) { status('Enter the 5-letter room code from your friend.', true); return; }
  initAudio();
  busy(true);
  status('Rowing over to room ' + code + '...');
  const net = new Net();
  try {
    const welcome = await net.join(code, prof());
    start(net, welcome);
  } catch (e) {
    status(e.message, true);
    busy(false);
  }
};
$('ldelete').onclick = () => {
  if (!confirm('Delete ALL your progress on this device?\n\nThis wipes your fish, tank, gear, and the team wallet / islands / fishdex saved here. This cannot be undone!')) return;
  for (const k of Object.keys(localStorage)) if (k.startsWith('reelidiots_')) localStorage.removeItem(k);
  location.reload();
};
$('lcode').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('ljoin').click(); });
