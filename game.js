// Pure game logic, shared by the browser and test.js.
const STEPS = [1, 2, 4, 7, 11, 16]; // seconds heard per attempt

function norm(s) {
  const clean = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  // drop "(feat. x)", "[Live]" and Spotify's " - Remastered 2011", unless nothing is left
  return clean(s.replace(/\(.*?\)|\[.*?\]| - .*$/g, '')) || clean(s);
}

const label = t => `${t.artist} – ${t.title}`;
const sameSong = (a, b) => norm(a.title) === norm(b.title) && norm(a.artist) === norm(b.artist);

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

if (typeof module !== 'undefined') module.exports = { STEPS, norm, label, sameSong, pickPreview };
