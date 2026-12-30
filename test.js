// run: node test.js
const assert = require('node:assert');
const { STEPS, POINTS, points, norm, close, judge, pickPreview } = require('./game.js');
const TEXT = require('./text.js');
const { parseVideo } = require('./game.js');
const { LISTS, listTracks } = require('./lists.js');

const pair = v => v && [v.artist, v.title];
assert.deepEqual(pair(parseVideo('Queen - Bohemian Rhapsody (Official Video)', 'Queen Official')), ['Queen', 'Bohemian Rhapsody']);
assert.deepEqual(pair(parseVideo('Dreams - 2004 Remaster', 'Fleetwood Mac - Topic')), ['Fleetwood Mac', 'Dreams - 2004 Remaster']);
assert.deepEqual(pair(parseVideo('Artist ft. Other – Song [HD] | Label', '')), ['Artist ft. Other', 'Song']);
assert.equal(parseVideo('My holiday vlog', 'Me'), null);
for (const name of Object.keys(LISTS)) {
  for (const t of listTracks(name)) assert(t.artist && t.title, `${name}: ${t.artist}`);
}

assert.equal(POINTS.length, STEPS.length);
const both = tries => points('title', tries) + points('artist', tries);
assert.deepEqual(STEPS.map((_, i) => both(i)), POINTS);
assert(points('artist', 0) > both(5) && points('title', 0) > both(5), 'one half at once beats both at the very end');

assert.equal(norm('Bohemian Rhapsody - Remastered 2011'), 'bohemian rhapsody');
assert.equal(norm('Beyoncé'), 'beyonce');
assert.equal(norm('(Intro)'), 'intro');

assert(close('bohemien rapsody', 'Bohemian Rhapsody'));
assert(close('quene', 'Queen'), 'swapped letters');
assert(close('beatles', 'The Beatles'));
assert(close('dancingqueen', 'Dancing Queen'));
assert(!close('abc', 'abd'), 'short names must be exact');
assert(!close('', 'Queen'));
assert(!close('under pressure', 'Bicycle Race'));

const track = { title: 'Under Pressure', artist: 'Queen', artists: ['Queen', 'David Bowie'] };
assert(judge({ title: 'under presure', artist: 'david bowie' }, track, 'both').right);
assert(!judge({ title: 'under pressure' }, track, 'both').right);
assert(judge({ title: 'under pressure' }, track, 'title').right);
assert(judge({ artist: 'quen' }, track, 'artist').right);
assert(!judge({ title: 'Hell' }, { title: 'Help', artist: 'x' }, 'title', { title: true }).right, 'other song from the list');

const r = (artistName, trackName) => ({ artistName, trackName, previewUrl: trackName });
const queen = { artist: 'Queen', title: 'Bohemian Rhapsody' };
assert.equal(pickPreview(queen, [r('Queen', 'Bohemian Rhapsody (Live Aid)'), r('Queen', 'Bohemian Rhapsody')]), 'Bohemian Rhapsody');
assert.equal(pickPreview(queen, [r('Cover Band', 'Bohemian Rhapsody')]), null);

assert.deepEqual(Object.keys(TEXT.nl).sort(), Object.keys(TEXT.en).sort());
console.log('ok');
