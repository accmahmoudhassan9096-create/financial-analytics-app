const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync(new URL('file:' + __dirname + '/../public/command-palette.js'), 'utf8');

const load = () => {
  const env = {
    window: {},
    document: { addEventListener() {}, getElementById: () => null, activeElement: null },
    SECTION_GROUPS: {
      finance: { label: 'المالية', icon: 'fa-scale-balanced', children: [
        { id: 'reports', label: 'التقارير المالية', icon: 'fa-chart-column' },
        { id: 'secret', label: 'قسم سري', icon: 'fa-lock' }
      ] }
    },
    canUserAccessSection: id => id !== 'secret',
    switchSection() {},
    console
  };
  vm.createContext(env);
  vm.runInContext(js, env);
  return env.window.CommandPalette;
};

test('palette lists accessible sections and hides forbidden ones', () => {
  const palette = load();
  const items = palette._buildItems('');
  assert.ok(items.some(i => i.id === 'reports'));
  assert.ok(items.some(i => i.id === 'finance'));
  assert.ok(items.some(i => i.id === 'dashboard'));
  assert.ok(!items.some(i => i.id === 'secret'));
});

test('palette filters by query and includes actions', () => {
  const palette = load();
  const actions = palette._buildItems('مزامنة');
  assert.equal(actions.length, 1);
  assert.equal(actions[0].kind, 'action');
  const none = palette._buildItems('كلام مش موجود');
  assert.equal(none.length, 0);
});
