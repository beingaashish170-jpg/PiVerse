/** node --experimental-strip-types src/features/settings/settings.check.ts */
import assert from 'node:assert/strict';
import { PREFS, readPrefs, settle, type Settings } from './settle.ts';

assert.deepEqual(readPrefs(null), PREFS);
assert.deepEqual(readPrefs({ outfit: 'crown', speed: 9, lens: 'no', text: 'large' }), { ...PREFS, text: 'large' });
assert.equal(readPrefs({ board: false }).board, false);

const on = { music: true, effects: true, voice: true, musicVolume: 0.6, effectsVolume: 0.7, voiceVolume: 0.9 }, usual: Settings = { ...PREFS, sound: on }, quiet = { ...on, music: false };
// the account's choices follow the student to a new device
assert.equal(settle(usual, { outfit: 'trek' }, [], true, usual).outfit, 'trek');
// music turned off before logging in stays off, whatever the account says
assert.deepEqual(settle({ ...usual, sound: quiet }, { sound: on, text: 'large' }, ['sound'], true, usual), { ...usual, sound: quiet, text: 'large' });
// a second student on the same computer does not inherit the first one's clothes
assert.equal(settle({ ...usual, outfit: 'school' }, {}, [], false, usual).outfit, 'own');
// nor what the first one changed and had not sent yet
assert.equal(settle({ ...usual, board: false }, {}, ['board'], false, usual).board, true);
assert.equal(settle({ ...usual, board: false }, {}, ['board'], true, usual).board, false);
console.log('settings: ok');
