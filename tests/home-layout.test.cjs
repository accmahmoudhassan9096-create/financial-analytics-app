const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync(new URL('file:' + __dirname + '/../public/home-reports.js'), 'utf8');

const load = () => {
  const store = new Map();
  const env = {
    window: {},
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    console
  };
  vm.createContext(env);
  vm.runInContext(js, env);
  return env.window.AnalyticsHome._layout;
};

test('home layout defaults to all cards visible', () => {
  const layout = load();
  assert.deepEqual(JSON.parse(JSON.stringify(layout.getHomeLayout().map(x => x.id))), ['ah-money', 'ah-fleet', 'ah-links']);
  assert.ok(layout.getHomeLayout().every(x => x.visible));
});

test('home layout persists order and visibility and fills missing cards', () => {
  const layout = load();
  layout.saveHomeLayout([{ id: 'ah-links', visible: false }, { id: 'ah-money', visible: true }, { id: 'ah-fleet', visible: true }]);
  const saved = layout.getHomeLayout();
  assert.equal(saved[0].id, 'ah-links');
  assert.equal(saved[0].visible, false);
  layout.saveHomeLayout([{ id: 'ah-money', visible: true }]);
  assert.equal(layout.getHomeLayout().length, 3);
});
