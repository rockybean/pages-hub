const $=id=>document.getElementById(id);
const embeddedApp=false;
const appIcon='./apple-touch-icon.png';
// The companion offline HTML replaces just this asset resolver with embedded data.
const art = key => './art/' + key + '.webp';
const song = './sea-breeze.mp3';
const effectsTrack = './foley.mp3';
const voiceTracks=['./voice-0.mp3','./voice-1.mp3','./voice-2.mp3'];
