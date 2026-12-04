import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageLine, retryLine, verdict } from '../extension/lib/verdict.js';
import { THREE_UP, region } from './helpers.js';

test('all up', () => {
  const v = verdict(THREE_UP);
  assert.equal(v.headline, 'Up from all locations');
  assert.equal(v.up, true);
  assert.deepEqual(v.lines.map((l) => l.text), ['up, 200, 120 ms', 'up, 200, 120 ms', 'up, 200, 120 ms']);
  assert.deepEqual(v.lines.map((l) => l.label), ['New York', 'Amsterdam', 'Tel Aviv']);
});

test('one of three down', () => {
  const v = verdict([region('nyc', 'New York', true), region('ams', 'Amsterdam', false, 500, 380), region('tlv', 'Tel Aviv', true)]);
  assert.equal(v.headline, 'Down from 1 of 3 locations');
  assert.equal(v.up, false);
  assert.equal(v.lines[1].text, 'down, 500, 380 ms');
});

test('two of three down', () => {
  const v = verdict([region('nyc', 'New York', false, 502), region('ams', 'Amsterdam', false, 502), region('tlv', 'Tel Aviv', true)]);
  assert.equal(v.headline, 'Down from 2 of 3 locations');
});

test('all down', () => {
  assert.equal(verdict([region('nyc', 'New York', false, 500), region('ams', 'Amsterdam', false, 500), region('tlv', 'Tel Aviv', false, 500)]).headline, 'Down from all locations');
});

test('a down location with no status code shows the reason', () => {
  const v = verdict([{ code: 'nyc', label: 'New York', up: false, status_code: null, response_time_ms: null, error: 'Connection timed out.' }]);
  assert.equal(v.lines[0].text, 'down, Connection timed out.');
});

test('partial: a location that did not answer in time is said so and not counted as up or down', () => {
  const up = verdict([region('nyc', 'New York', true), region('ams', 'Amsterdam', true), region('tlv', 'Tel Aviv', null)]);
  assert.equal(up.headline, 'Up from 2 of 3 locations');
  assert.equal(up.up, true);
  assert.deepEqual(up.lines[2], { label: 'Tel Aviv', up: null, text: 'no answer in time' });

  assert.equal(verdict([region('nyc', 'New York', false, 500), region('ams', 'Amsterdam', false, 500), region('tlv', 'Tel Aviv', null)]).headline, 'Down from 2 of 3 locations');
  assert.equal(verdict([region('nyc', 'New York', false, 500), region('ams', 'Amsterdam', true), region('tlv', 'Tel Aviv', null)]).headline, 'Down from 1 of 2 locations that answered');
});

test('regions missing: none answered, and no regions at all', () => {
  assert.equal(verdict([region('nyc', 'New York', null), region('ams', 'Amsterdam', null)]).headline, 'No location answered in time');
  assert.equal(verdict([]).headline, 'No location answered in time');
  assert.equal(verdict(undefined).headline, 'No location answered in time');
  assert.equal(verdict([]).up, null);
});

test('no promise of speed or accuracy anywhere in the wording', () => {
  const all = [THREE_UP, [region('nyc', 'New York', false, 500)], [region('nyc', 'New York', null)], []]
    .map((r) => JSON.stringify(verdict(r))).join(' ');
  assert.doesNotMatch(all, /instant|real-?time|accurate|guarantee/i);
});

test('a 429 says to try again in a minute, or in the Retry-After minutes when longer', () => {
  assert.equal(retryLine(1), 'Try again in a minute.');
  assert.equal(retryLine(60), 'Try again in a minute.');
  assert.equal(retryLine(61), 'Try again in 2 minutes.');
  assert.equal(retryLine(600), 'Try again in 10 minutes.');
  assert.equal(retryLine(Number.NaN), 'Try again in a minute.');
});

test('the age of a reused result', () => {
  assert.equal(ageLine(0), '0 seconds ago');
  assert.equal(ageLine(1), '1 second ago');
  assert.equal(ageLine(42), '42 seconds ago');
  assert.equal(ageLine(120), '2 minutes ago');
});
