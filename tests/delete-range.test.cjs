const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync(new URL('file:' + __dirname + '/../public/filters.js'), 'utf8');

const load = () => {
  const env = {
    window: {},
    document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: {},
    setTimeout() {}, clearTimeout() {},
    console
  };
  vm.createContext(env);
  vm.runInContext(js, env);
  return env;
};
const plain = v => JSON.parse(JSON.stringify(v));

test('delete range bounds: single day crosses month/year boundaries', () => {
  const env = load();
  assert.equal(typeof env.deleteRangeBounds, 'function');
  assert.deepEqual(plain(env.deleteRangeBounds('day', '2026-12-31', '')), { from: '2026-12-31', to: '2027-01-01' });
  assert.deepEqual(plain(env.deleteRangeBounds('day', '2026-02-28', '')), { from: '2026-02-28', to: '2026-03-01' });
});

test('delete range bounds: month range with December rollover', () => {
  const env = load();
  assert.deepEqual(plain(env.deleteRangeBounds('month', '', '2026-12')), { from: '2026-12-01', to: '2027-01-01' });
  assert.deepEqual(plain(env.deleteRangeBounds('month', '', '2026-01')), { from: '2026-01-01', to: '2026-02-01' });
});

test('delete range bounds: all scope has no bounds and invalid input is rejected', () => {
  const env = load();
  assert.equal(env.deleteRangeBounds('all', '', ''), null);
  assert.equal(env.deleteRangeBounds('day', 'not-a-date', ''), null);
  assert.equal(env.deleteRangeBounds('month', '', 'bad'), null);
});
