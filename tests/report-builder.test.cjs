const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync(new URL('file:' + __dirname + '/../public/report-builder.js'), 'utf8');

const load = () => {
  const env = {
    window: {},
    document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    extractRowDate: r => {
      const d = String(r['التاريخ والوقت'] || '').slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(d) ? { fullDate: d, yearMonth: d.slice(0, 7) } : null;
    },
    console
  };
  vm.createContext(env);
  vm.runInContext(js, env);
  return env.window.ReportBuilder;
};

const fixture = () => [
  { 'التاريخ والوقت': '2026-01-10T10:00:00', 'اسم الفرع': 'الرياض', 'قبض': '100', 'صرف': '20', 'البــيـان': 'إيجار' },
  { 'التاريخ والوقت': '2026-02-01T10:00:00', 'اسم الفرع': 'الرياض', 'قبض': '50', 'صرف': '0', 'البــيـان': 'إيجار' },
  { 'التاريخ والوقت': '2026-01-15T10:00:00', 'اسم الفرع': 'جدة', 'قبض': '30', 'صرف': '10', 'البــيـان': 'صيانة' }
];
const cfg = overrides => ({ from: '', to: '', branch: '', action: '', payment: '', q: '', columns: [], ...overrides });

test('report builder filters by date range, branch and free text', () => {
  const rb = load();
  const jan = rb._filter(fixture(), cfg({ from: '2026-01-01', to: '2026-01-31' }));
  assert.equal(jan.length, 2);
  const riyadh = rb._filter(fixture(), cfg({ branch: 'الرياض' }));
  assert.equal(riyadh.length, 2);
  const text = rb._filter(fixture(), cfg({ q: 'صيانة' }));
  assert.equal(text.length, 1);
  const combined = rb._filter(fixture(), cfg({ from: '2026-01-01', to: '2026-01-31', branch: 'الرياض', q: 'إيجار' }));
  assert.equal(combined.length, 1);
});

test('report builder summary totals inflow, outflow and net', () => {
  const rb = load();
  const sum = rb._summary(rb._filter(fixture(), cfg({ from: '2026-01-01', to: '2026-01-31' })));
  assert.equal(sum.count, 2);
  assert.equal(sum.inflow, 130);
  assert.equal(sum.outflow, 30);
  assert.equal(sum.net, 100);
});

test('report builder exposes the column catalog', () => {
  const rb = load();
  const ids = rb._columns.map(c => c.id);
  ['date', 'branch', 'voucher', 'action', 'payment', 'inflow', 'outflow'].forEach(id => assert.ok(ids.includes(id)));
});
