const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync(new URL('file:' + __dirname + '/../public/home-dashboard.js'), 'utf8');

const load = data => {
  const env = {
    window: {},
    document: { getElementById: () => null, addEventListener() {}, body: { classList: { contains: () => false } } },
    getActiveDataset: () => data,
    extractRowDate: r => {
      const d = String(r['التاريخ والوقت'] || '').slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(d) ? { fullDate: d, yearMonth: d.slice(0, 7) } : null;
    },
    Intl, console
  };
  vm.createContext(env);
  vm.runInContext(js, env);
  return env.window.HomeDashboard;
};

const fixture = [
  { 'التاريخ والوقت': '2026-01-10T10:00:00', 'اسم الفرع': 'الرياض', 'قبض': '100', 'صرف': '20' },
  { 'التاريخ والوقت': '2026-01-10T12:00:00', 'اسم الفرع': 'جدة', 'قبض': '50', 'صرف': '5' },
  { 'التاريخ والوقت': '2026-01-11T09:00:00', 'اسم الفرع': 'الرياض', 'قبض': '30', 'صرف': '10' }
];

test('daily grouping sums inflow and outflow per day', () => {
  const hd = load(fixture);
  const groups = hd._groupDaily(fixture);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].key, '2026-01-10');
  assert.equal(groups[0].in, 150);
  assert.equal(groups[0].out, 25);
  assert.equal(groups[1].in, 30);
  assert.equal(groups[1].out, 10);
});
