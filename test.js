// run: node test.js
const assert = require('node:assert');
const { norm, sameSong, pickPreview } = require('./game.js');

assert.equal(norm('Bohemian Rhapsody - Remastered 2011'), 'bohemian rhapsody');
assert.equal(norm('Beyoncé'), 'beyonce');
assert.equal(norm('(Intro)'), 'intro');
assert(sameSong({ artist: 'Queen', title: 'Bohemian Rhapsody' }, { artist: 'queen', title: 'Bohemian Rhapsody - 2011 Mix' }));
assert(!sameSong({ artist: 'Queen', title: 'Under Pressure' }, { artist: 'Queen', title: 'Bicycle Race' }));

const r = (artistName, trackName) => ({ artistName, trackName, previewUrl: trackName });
const track = { artist: 'Queen', title: 'Bohemian Rhapsody' };
assert.equal(pickPreview(track, [r('Queen', 'Bohemian Rhapsody (Live Aid)'), r('Queen', 'Bohemian Rhapsody')]), 'Bohemian Rhapsody');
assert.equal(pickPreview(track, [r('Cover Band', 'Bohemian Rhapsody')]), null);
console.log('ok');
