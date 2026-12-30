const $ = id => document.getElementById(id);
const CLIENT_ID = '1da80b4485f54f7a98f4157a4f242b1c'; // public by design: PKCE uses no secret
// YouTube stays hidden until there is a Google OAuth client ID here (see README)
const GOOGLE_CLIENT_ID = '';
const GENRES = { Pop: 14, Rock: 21, 'Hip-hop': 18, Dance: 17, 'R&B': 15, Alternative: 20, Metal: 1153, Country: 6 };
const redirectUri = location.origin + location.pathname;
const store = localStorage;

let lang = store.lang || (navigator.language.startsWith('nl') ? 'nl' : 'en');
let pool = [];    // all loaded tracks
let queue = [];   // tracks not yet played
let round = null; // { track, tries, done, got, gained }
let scoring = false; // challenge: points, ROUNDS songs, no suggestions
let score = 0;
let played = 0;
let generation = 0; // bumps whenever a round is started or left, to drop late searches
let listsLoaded = false;
const audio = new Audio();
let stopTimer;

const t = (key, ...args) => {
  const v = TEXT[lang][key];
  return typeof v === 'function' ? v(...args) : v;
};
const say = msg => { $('status').textContent = msg; };
const fail = e => say(e.message);

function show(id) {
  for (const s of document.querySelectorAll('section')) s.hidden = s.id !== id;
  say('');
}

function translate() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const id of ['search', 'ytSearch']) {
    $(id).placeholder = t('search');
    $(id).setAttribute('aria-label', t('search'));
  }
  $('lang').textContent = lang === 'nl' ? 'English' : 'Nederlands';
  if (round) update();
  if (!$('end').hidden) renderEnd();
}

// ---- Spotify login (PKCE, no secret needed) ----
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => b64url(crypto.getRandomValues(new Uint8Array(48)));

async function login() {
  const verifier = random(), state = random();
  sessionStorage.verifier = verifier;
  sessionStorage.state = state;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: CLIENT_ID, response_type: 'code', redirect_uri: redirectUri, state,
    scope: 'user-library-read playlist-read-private playlist-read-collaborative',
    code_challenge_method: 'S256', code_challenge: b64url(hash),
  });
}

async function token(params) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', body: new URLSearchParams({ client_id: CLIENT_ID, ...params }),
  });
  if (!res.ok) {
    if (res.status === 400) logout();
    throw new Error(t('loginFail'));
  }
  const data = await res.json();
  store.access = data.access_token;
  store.expires = Date.now() + (data.expires_in - 60) * 1000;
  if (data.refresh_token) store.refresh = data.refresh_token;
}

function logout() {
  for (const k of ['access', 'refresh', 'expires']) store.removeItem(k);
  listsLoaded = false;
  $('sources').replaceChildren();
  renderSpotify();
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
  if (!res.ok) throw new Error(res.status === 403 ? t('spotify403') : t('spotifyError', res.status));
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

// ---- YouTube (Google's token flow for browser apps: no secret, token lasts an hour) ----
const ytSignedIn = () => Date.now() < Number(sessionStorage.ytExpires);
let ytLoaded = false;

function ytLogin() {
  sessionStorage.state = random();
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'token', state: sessionStorage.state,
    scope: 'https://www.googleapis.com/auth/youtube.readonly',
  });
}

function ytLogout() {
  sessionStorage.removeItem('ytToken');
  sessionStorage.removeItem('ytExpires');
  ytLoaded = false;
  $('ytSources').replaceChildren();
  renderYoutube();
}

async function ytAll(path, params) {
  const out = [];
  let pageToken = '';
  do {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?` + new URLSearchParams({ ...params, maxResults: 50, pageToken }),
      { headers: { Authorization: 'Bearer ' + sessionStorage.ytToken } });
    if (!res.ok) {
      if (res.status === 401) ytLogout();
      throw new Error(t('ytError', res.status));
    }
    const page = await res.json();
    out.push(...page.items);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return out;
}

async function ytTracks(id) {
  const items = id === 'liked'
    ? (await ytAll('videos', { part: 'snippet', myRating: 'like' })).filter(v => v.snippet.categoryId === '10') // 10 = Music
    : await ytAll('playlistItems', { part: 'snippet', playlistId: id });
  return items.flatMap(({ snippet: s }) => parseVideo(s.title, id === 'liked' ? s.channelTitle : s.videoOwnerChannelTitle) || []);
}

function renderYoutube() {
  $('youtube').hidden = !GOOGLE_CLIENT_ID;
  $('ytOut').hidden = ytSignedIn();
  $('ytIn').hidden = !ytSignedIn();
}

async function showYoutube() {
  renderYoutube();
  if (!ytSignedIn() || ytLoaded) return;
  ytLoaded = true;
  try {
    const lists = await ytAll('playlists', { part: 'snippet', mine: true });
    $('ytSources').replaceChildren();
    addSource('ytSources', t('ytLiked'), 'yt:liked').dataset.t = 'ytLiked';
    for (const p of lists) addSource('ytSources', p.snippet.title, 'yt:' + p.id);
  } catch (e) {
    ytLoaded = false;
    throw e;
  }
}

// ---- choosing sources ----
function addSource(list, name, value, checked = false) {
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', value, checked });
  const text = document.createElement('span');
  text.textContent = name;
  const row = document.createElement('label');
  row.append(box, ' ', text);
  $(list).append(row);
  return text;
}

function renderSpotify() {
  $('loggedOut').hidden = !!store.refresh;
  $('loggedIn').hidden = !store.refresh;
}

async function showPick() {
  generation++;
  stop();
  round = null;
  show('pick');
  $('rules').hidden = !scoring;
  $('answerChoice').hidden = scoring;
  renderSpotify();
  showYoutube().catch(fail);
  if (!store.refresh || listsLoaded) return;
  listsLoaded = true;
  say(t('loadingLists'));
  try {
    const [me, lists] = await Promise.all([api('me'), all('me/playlists?limit=50')]);
    $('sources').replaceChildren();
    addSource('sources', t('liked'), 'me/tracks?limit=50', true).dataset.t = 'liked';
    // Spotify only returns the songs of playlists you own or collaborate on
    for (const p of lists) if (p && (p.owner?.id === me.id || p.collaborative)) addSource('sources', p.name, `playlists/${p.id}/items?limit=50`);
    say('');
  } catch (e) {
    listsLoaded = false;
    throw e;
  }
}

async function spotifyTracks(url) {
  return (await all(url)).flatMap(entry => {
    const s = entry.item || entry.track;
    if (s?.type !== 'track' || !s.name || !s.artists?.[0]?.name) return [];
    return { title: s.name, artist: s.artists[0].name, artists: s.artists.map(a => a.name) };
  });
}

// Apple's chart per genre already contains the preview, no search needed
async function genreTracks(id) {
  const res = await fetch(`https://itunes.apple.com/nl/rss/topsongs/limit=100/genre=${id}/json`);
  if (!res.ok) throw new Error(t('appleBusy'));
  return ((await res.json()).feed.entry || []).flatMap(e => {
    const preview = [e.link].flat().find(l => l.attributes.type?.startsWith('audio'))?.attributes.href;
    if (!preview) return [];
    const artist = e['im:artist'].label;
    return { title: e['im:name'].label, artist, artists: [artist, ...artist.split(/\s*[,&]\s*/)], preview };
  });
}

async function loadTracks() {
  const boxes = [...document.querySelectorAll('#pick input[value]:checked')].filter(i => i.closest('#sources, #ytSources, #lists, #genres'));
  if (!boxes.length) return say(t('pickOne'));
  $('load').disabled = true;
  try {
    const found = new Map();
    for (const [i, box] of boxes.entries()) {
      say(t('loading', i + 1, boxes.length));
      const [kind, id] = box.value.split(/:(.*)/);
      const tracks = kind === 'genre' ? await genreTracks(id)
        : kind === 'list' ? listTracks(id)
        : kind === 'yt' ? await ytTracks(id)
        : await spotifyTracks(box.value);
      for (const track of tracks) found.set(`${track.artist} – ${track.title}`, track);
    }
    start([...found.values()]);
  } finally {
    $('load').disabled = false;
  }
}

// ---- game ----
const mode = () => (scoring ? 'both' : $('answerMode').value);
const unique = values => [...new Set(values)].sort((a, b) => a.localeCompare(b));

// challenge mode leaves the lists empty
function fillSuggestions() {
  const songs = scoring || $('challenge').checked ? [] : pool;
  for (const part of ['title', 'artist']) $(part + 's').replaceChildren(...unique(songs.map(s => s[part])).map(v => new Option(v)));
}

function start(tracks) {
  if (!tracks.length) return say(t('noTracks'));
  pool = tracks;
  score = played = 0;
  queue = [...tracks].sort(() => Math.random() - 0.5); // shortcut: slightly biased shuffle, fine for a game
  for (const part of ['title', 'artist']) $(part + 'Field').hidden = mode() !== 'both' && mode() !== part;
  fillSuggestions();
  nextRound().catch(fail);
}

async function findPreview(track) {
  if (track.preview) return track.preview;
  const res = await fetch('https://itunes.apple.com/search?' + new URLSearchParams({
    term: `${track.artist} ${norm(track.title)}`, media: 'music', entity: 'song', limit: 25, country: 'NL',
  }));
  if (!res.ok) throw new Error(t('appleBusy'));
  return pickPreview(track, (await res.json()).results);
}

async function nextRound() {
  if (scoring && played && (played === ROUNDS || !queue.length)) return showEnd();
  const mine = ++generation;
  stop();
  show('game');
  round = null;
  $('play').disabled = $('guessBtn').disabled = $('more').disabled = $('skipSong').disabled = true;
  $('next').hidden = true;
  $('score').hidden = !scoring;
  $('score').textContent = '';
  $('title').readOnly = $('artist').readOnly = false;
  $('history').replaceChildren();
  $('title').value = $('artist').value = $('answer').textContent = $('play').textContent = '';
  say(t('searching'));
  let url = null, track;
  try {
    while (!url && queue.length && mine === generation) {
      track = queue.pop();
      url = await findPreview(track);
    }
  } catch (e) {
    if (mine !== generation) return;
    queue.push(track);
    $('next').hidden = false;
    throw e;
  }
  if (mine !== generation) return;
  if (!url) return say(t('empty'));
  round = { track, tries: 0, done: false, got: {}, gained: 0 };
  played++;
  audio.src = url;
  $('play').disabled = $('guessBtn').disabled = $('more').disabled = $('skipSong').disabled = false;
  say('');
  update();
}

function update() {
  const { tries, done } = round;
  $('play').textContent = done ? t('playAll') : t('play', STEPS[tries]);
  $('score').textContent = t('score', played, ROUNDS, score);
  $('next').textContent = scoring && (played === ROUNDS || !queue.length) ? t('seeScore') : t('nextSong');
  $('more').textContent = tries + 1 < STEPS.length ? t('more', STEPS[tries + 1] - STEPS[tries]) : t('giveUp');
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
    if (round && !round.done) stopTimer = setTimeout(stop, STEPS[round.tries] * 1000);
  };
  audio.play().catch(e => { if (e.name !== 'AbortError') say(t('playFail')); });
}

function log(text) {
  const li = document.createElement('li');
  li.textContent = text;
  $('history').append(li);
}

function finish(verdict) {
  round.done = true;
  stop();
  $('answer').textContent = `${t(verdict)} ${t('answer', `${round.track.artist} – ${round.track.title}`)}${scoring ? ` ${t('gained', round.gained)}` : ''}`;
  $('guessBtn').disabled = $('more').disabled = $('skipSong').disabled = true;
  $('next').hidden = false;
  update();
}

function renderEnd() {
  $('final').textContent = t('final', score, played * POINTS[0]);
}

function showEnd() {
  generation++;
  stop();
  round = null;
  show('end');
  renderEnd();
}

// one step further: after a wrong guess, or when asked for
function advance() {
  if (round.tries + 1 === STEPS.length) return finish('wrong');
  round.tries++;
  update();
}

function submit() {
  if (!round || round.done) return;
  const guess = {}, listed = {};
  for (const part of ['title', 'artist']) {
    guess[part] = $(part + 'Field').hidden ? '' : $(part).value.trim();
    listed[part] = [...$(part + 's').options].some(o => o.value === guess[part]);
  }
  if (!guess.title && !guess.artist) return say(t('fill'));
  say('');
  const result = judge(guess, round.track, mode(), listed);
  // each half scores once, at the attempt it was first right
  let gain = 0;
  if (scoring) {
    for (const part of ['title', 'artist']) {
      if (result[part] && !round.got[part]) gain += points(part, round.tries);
      round.got[part] ||= result[part];
      $(part).readOnly = round.got[part];
    }
    result.right = round.got.title && round.got.artist;
    score += gain;
    round.gained += gain;
  }
  const typed = [guess.artist, guess.title].filter(Boolean).join(' – ');
  const hints = mode() === 'both' && !result.right
    ? ['artist', 'title'].filter(p => result[p]).map(p => t(p + 'Ok')) : [];
  log(`${result.right ? '✅' : '❌'} ${typed}${hints.length ? ` (${hints.join(', ')})` : ''}${gain ? ` ${t('gained', gain)}` : ''}`);
  update();
  // in 'both' mode a correct half stays filled in
  for (const part of ['title', 'artist']) if (mode() !== 'both' || !result[part]) $(part).value = '';
  if (result.right) finish('right');
  else advance();
}

$('lang').onclick = () => { lang = store.lang = lang === 'nl' ? 'en' : 'nl'; translate(); };
$('solo').onclick = () => { scoring = false; showPick().catch(fail); };
$('compete').onclick = () => { scoring = true; showPick().catch(fail); };
$('again').onclick = () => start(pool);
$('endBack').onclick = () => showPick().catch(fail);
$('login').onclick = () => login().catch(fail);
$('logout').onclick = logout;
$('load').onclick = () => loadTracks().catch(fail);
for (const [input, list] of [['search', 'sources'], ['ytSearch', 'ytSources']]) {
  $(input).oninput = () => {
    const q = $(input).value.toLowerCase();
    for (const row of $(list).children) row.hidden = !row.textContent.toLowerCase().includes(q);
  };
}
$('ytLogin').onclick = ytLogin;
$('ytLogout').onclick = ytLogout;
$('play').onclick = play;
$('more').onclick = () => { log('⏭ ' + t('longer')); advance(); };
$('skipSong').onclick = () => finish('skipped');
$('next').onclick = () => nextRound().catch(fail);
$('guessForm').onsubmit = e => { e.preventDefault(); submit(); };
$('pickBack').onclick = () => { generation++; show('home'); };
$('gameBack').onclick = () => showPick().catch(fail);

async function init() {
  for (const name of Object.keys(LISTS)) addSource('lists', name, 'list:' + name);
  for (const [name, id] of Object.entries(GENRES)) addSource('genres', name, 'genre:' + id);
  $('answerMode').value = store.answerMode || 'both';
  $('challenge').checked = store.challenge === '1';
  $('answerMode').onchange = () => { store.answerMode = mode(); };
  $('challenge').onchange = () => { store.challenge = $('challenge').checked ? '1' : ''; fillSuggestions(); };
  $('openSettings').onclick = () => $('settings').showModal();
  translate();
  const hash = new URLSearchParams(location.hash.slice(1)); // Google answers in the fragment
  if (hash.has('access_token') || hash.has('error')) {
    history.replaceState(null, '', redirectUri);
    if (hash.get('state') !== sessionStorage.state || !hash.has('access_token')) throw new Error(t('loginStop'));
    sessionStorage.ytToken = hash.get('access_token');
    sessionStorage.ytExpires = Date.now() + (Number(hash.get('expires_in')) - 60) * 1000;
    return showPick();
  }
  const q = new URLSearchParams(location.search);
  if (q.has('code') || q.has('error')) {
    history.replaceState(null, '', redirectUri);
    if (q.get('state') !== sessionStorage.state || !q.has('code')) throw new Error(t('loginStop'));
    await token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri, code_verifier: sessionStorage.verifier });
    await showPick();
  }
}
init().catch(fail);
