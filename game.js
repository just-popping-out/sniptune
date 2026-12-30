// Pure game logic, shared by the browser and test.js.
const STEPS = [1, 2, 4, 7, 11, 16]; // seconds heard per attempt

// Challenge points by attempt; the title is worth 60% and the artist 40%.
// The artist alone at 1 sec (40) beats both at 16 sec (30).
const POINTS = [100, 85, 70, 55, 40, 30];
const points = (part, tries) => Math.round(POINTS[tries] * (part === 'title' ? 0.6 : 0.4));
const ROUNDS = 10;

function norm(s) {
  const clean = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // drop "(feat. x)", "[Live]" and Spotify's " - Remastered 2011", unless nothing is left
  return clean(s.replace(/\(.*?\)|\[.*?\]| - .*$/g, '')) || clean(s);
}

// Edit distance where swapping two neighbouring letters counts as one mistake.
function distance(a, b) {
  const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

const squash = s => norm(s).replace(/^the /, '').replace(/ /g, '');

// Typo tolerant: about 1 mistake per 4 letters, none for names of 3 letters or less.
function close(guess, answer) {
  const g = squash(guess), a = squash(answer);
  const slack = a.length < 4 ? 0 : Math.max(1, Math.floor(a.length / 4));
  return g !== '' && distance(g, a) <= slack;
}

const artistsOf = track => track.artists || [track.artist];

// guess: {title, artist}; mode: 'both' | 'title' | 'artist'.
// A value picked from the suggestion list must match exactly, so a similar other song does not count.
function judge(guess, track, mode, listed = {}) {
  const match = (text, answer, isListed) => (isListed ? squash(text) === squash(answer) : close(text, answer));
  const title = match(guess.title || '', track.title, listed.title);
  const artist = artistsOf(track).some(a => match(guess.artist || '', a, listed.artist));
  const right = mode === 'title' ? title : mode === 'artist' ? artist : title && artist;
  return { title, artist, right };
}

// Best iTunes search result for a track: same artist and title, exact title first.
function pickPreview(track, results) {
  const artist = norm(track.artist);
  const ok = results.filter(r => {
    if (!r.previewUrl) return false;
    const a = norm(r.artistName);
    return (a.includes(artist) || artist.includes(a)) && norm(r.trackName) === norm(track.title);
  });
  const exact = ok.find(r => r.trackName.toLowerCase() === track.title.toLowerCase());
  return (exact || ok[0])?.previewUrl ?? null;
}

// YouTube has no artist field: take it from a "Artist - Topic" channel or an "Artist - Song" title.
// Returns null when neither is there.
function parseVideo(videoTitle, channel = '') {
  let artist = channel.endsWith(' - Topic') ? channel.slice(0, -8) : '';
  let title = videoTitle;
  if (!artist) {
    const parts = videoTitle.split(/\s+[-–—]\s+/);
    if (parts.length < 2) return null;
    [artist, title] = parts;
  }
  title = title.replace(/\s*[([][^)\]]*[)\]]|\s*\|.*$|\s+(feat|ft)\.? .*$/gi, '').replace(/^["']|["']$/g, '').trim();
  artist = artist.trim();
  if (!artist || !title) return null;
  return { title, artist, artists: [artist, ...artist.split(/\s*(?:,|&| x | feat\.? | ft\.? )\s*/i)] };
}

if (typeof module !== 'undefined') module.exports = { parseVideo, STEPS, POINTS, points, norm, close, judge, pickPreview };
