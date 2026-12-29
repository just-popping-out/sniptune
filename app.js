const $ = id => document.getElementById(id);
const redirectUri = location.origin + location.pathname;
const store = localStorage;

let pool = [];    // all loaded tracks
let queue = [];   // tracks not yet played
let round = null; // { track, tries, done }
const audio = new Audio();
let stopTimer;

function show(id) {
  for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id;
}
const say = msg => { $('status').textContent = msg; };
const fail = e => say(e.message);

// ---- Spotify login (PKCE, no secret needed) ----
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => b64url(crypto.getRandomValues(new Uint8Array(48)));

async function login() {
  const clientId = $('clientId').value.trim();
  if (!clientId) return say('Vul eerst je Client ID in.');
  store.clientId = clientId;
  const verifier = random(), state = random();
  sessionStorage.verifier = verifier;
  sessionStorage.state = state;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: clientId, response_type: 'code', redirect_uri: redirectUri, state,
    scope: 'user-library-read playlist-read-private playlist-read-collaborative',
    code_challenge_method: 'S256', code_challenge: b64url(hash),
  });
}

async function token(params) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', body: new URLSearchParams({ client_id: store.clientId, ...params }),
  });
  if (!res.ok) {
    if (res.status === 400) logout();
    throw new Error('Inloggen bij Spotify mislukt, probeer opnieuw.');
  }
  const t = await res.json();
  store.access = t.access_token;
  store.expires = Date.now() + (t.expires_in - 60) * 1000;
  if (t.refresh_token) store.refresh = t.refresh_token;
}

function logout() {
  for (const k of ['access', 'refresh', 'expires']) store.removeItem(k);
  show('setup');
}

async function api(url, retries = 3) {
  if (Date.now() > Number(store.expires)) await token({ grant_type: 'refresh_token', refresh_token: store.refresh });
  const res = await fetch(new URL(url, 'https://api.spotify.com/v1/'), { headers: { Authorization: 'Bearer ' + store.access } });
  if (res.status === 429) {
    await new Promise(r => setTimeout(r, (Number(res.headers.get('Retry-After')) || 5) * 1000));
    return api(url, retries);
  }
  // 5xx is a hiccup on Spotify's side, usually gone after a moment
  if (res.status >= 500 && retries) {
    await new Promise(r => setTimeout(r, 2000));
    return api(url, retries - 1);
  }
  if (!res.ok) throw new Error(`Spotify gaf een fout (${res.status}). ` + (res.status === 403
    ? 'Staat je account bij de app onder "User Management"?'
    : 'Vernieuw de pagina en probeer het opnieuw.'));
  return res.json();
}

async function all(url) {
  const out = [];
  while (url) {
    const page = await api(url);
    out.push(...page.items);
    url = page.next;
  }
  return out;
}

// ---- choosing sources ----
function addSource(name, url) {
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', value: url, checked: url.startsWith('me/') });
  const row = document.createElement('label');
  row.append(box, ' ' + name);
  $('sources').append(row);
}

async function showSources() {
  show('pick');
  say('Afspeellijsten ophalen…');
  const [me, lists] = await Promise.all([api('me'), all('me/playlists?limit=50')]);
  $('sources').replaceChildren();
  addSource('Liked songs', 'me/tracks?limit=50');
  // Spotify only returns the songs of playlists you own or collaborate on
  for (const p of lists) if (p && (p.owner?.id === me.id || p.collaborative)) addSource(p.name, `playlists/${p.id}/items?limit=50`);
  say('');
}

async function loadTracks() {
  const urls = [...$('sources').querySelectorAll('input:checked')].map(i => i.value);
  if (!urls.length) return say('Kies minstens één lijst.');
  $('load').disabled = true;
  try {
    const found = new Map();
    for (const [i, url] of urls.entries()) {
      say(`Nummers ophalen (${i + 1}/${urls.length})…`);
      for (const entry of await all(url)) {
        const t = entry.item || entry.track;
        if (t?.type !== 'track' || !t.name || !t.artists?.[0]?.name) continue;
        const track = { title: t.name, artist: t.artists[0].name };
        found.set(label(track), track);
      }
    }
    start([...found.values()]);
  } finally {
    $('load').disabled = false;
  }
}

// ---- game ----
function start(tracks) {
  if (!tracks.length) return say('Geen nummers gevonden in deze lijsten.');
  pool = tracks;
  queue = [...tracks].sort(() => Math.random() - 0.5); // shortcut: slightly biased shuffle, fine for a game
  $('songs').replaceChildren(...pool.map(t => new Option(label(t))).sort((a, b) => a.value.localeCompare(b.value)));
  nextRound().catch(fail);
}

async function findPreview(track) {
  const res = await fetch('https://itunes.apple.com/search?' + new URLSearchParams({
    term: `${track.artist} ${norm(track.title)}`, media: 'music', entity: 'song', limit: 25, country: 'NL',
  }));
  if (!res.ok) throw new Error('Apple is even druk (te veel zoekopdrachten). Wacht een minuut en druk op "Volgende".');
  return pickPreview(track, (await res.json()).results);
}

async function nextRound() {
  stop();
  show('game');
  round = null;
  $('play').disabled = $('guessBtn').disabled = $('skip').disabled = true;
  $('next').hidden = true;
  $('history').replaceChildren();
  $('guess').value = $('answer').textContent = '';
  say('Fragment zoeken…');
  let url = null, track;
  try {
    while (!url && queue.length) {
      track = queue.pop();
      url = await findPreview(track);
    }
  } catch (e) {
    if (track) queue.push(track);
    $('next').hidden = false;
    throw e;
  }
  if (!url) return say(`Alle nummers gehad! Van de ${pool.length} nummers is er niets meer over.`);
  round = { track, tries: 0, done: false };
  audio.src = url;
  $('play').disabled = $('guessBtn').disabled = $('skip').disabled = false;
  say('');
  update();
}

function update() {
  $('play').textContent = round.done ? '▶ Heel fragment' : `▶ Speel ${STEPS[round.tries]} sec`;
}

function stop() {
  clearTimeout(stopTimer);
  audio.pause();
}

function play() {
  stop();
  audio.currentTime = 0;
  audio.onplaying = () => {
    clearTimeout(stopTimer);
    if (!round.done) stopTimer = setTimeout(stop, STEPS[round.tries] * 1000);
  };
  audio.play().catch(() => say('Afspelen lukt niet. Probeer "Volgende".'));
}

function attempt(guess) {
  const right = guess && sameSong(guess, round.track);
  const li = document.createElement('li');
  li.textContent = guess ? `${right ? '✅' : '❌'} ${label(guess)}` : '⏭ Overgeslagen';
  $('history').append(li);
  $('guess').value = '';
  say('');
  if (!right) round.tries++;
  if (right || round.tries === STEPS.length) {
    round.done = true;
    stop();
    $('answer').textContent = `${right ? 'Goed!' : 'Helaas.'} Het was: ${label(round.track)}`;
    $('guessBtn').disabled = $('skip').disabled = true;
    $('next').hidden = false;
  }
  update();
}

$('login').onclick = () => login().catch(fail);
$('load').onclick = () => loadTracks().catch(fail);
$('logout').onclick = () => { logout(); say(''); };
$('play').onclick = play;
$('skip').onclick = () => attempt(null);
$('next').onclick = () => nextRound().catch(fail);
$('guessForm').onsubmit = e => {
  e.preventDefault();
  if (!round || round.done) return;
  const guess = pool.find(t => label(t) === $('guess').value);
  if (!guess) return say('Kies een nummer uit de lijst.');
  attempt(guess);
};

async function init() {
  $('redirect').textContent = redirectUri;
  $('clientId').value = store.clientId || '';
  const q = new URLSearchParams(location.search);
  if (q.has('code') || q.has('error')) {
    history.replaceState(null, '', redirectUri);
    if (q.get('state') !== sessionStorage.state || !q.has('code')) throw new Error('Inloggen afgebroken.');
    await token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri, code_verifier: sessionStorage.verifier });
  }
  if (store.refresh) await showSources();
}
init().catch(fail);
