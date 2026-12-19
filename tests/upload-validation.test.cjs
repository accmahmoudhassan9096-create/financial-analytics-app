const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync(new URL('file:' + __dirname + '/../public/data-io.js'), 'utf8');

const load = () => {
  const env = {
    window: { addEventListener() {} },
    document: { getElementById: () => null, querySelectorAll: () => [], addEventListener() {} },
    console
  };
  vm.createContext(env);
  vm.runInContext(js, env);
  return env;
};

const row = overrides => ({
  'التاريخ والوقت': '2026-01-15T10:30:00',
  'قبض': '1,500.50',
  'صرف': '',
  'رقم السند': '123',
  'اسم الفرع': 'فرع الرياض',
  'تسلسل الفرع': '1',
  ...overrides
});

test('upload mapping accepts a valid row and normalizes values', () => {
  const env = load();
  const rows = env.mapNewAnalyticsUpload([row()]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].inflow, 1500.5);
  assert.equal(rows[0].outflow, 0);
  assert.equal(rows[0].voucher_no, '123');
  assert.equal(rows[0].branch_name, 'فرع الرياض');
  assert.match(rows[0].txn_date, /^2026-01-15T/);
});

test('upload mapping reports every invalid row with its reason', () => {
  const env = load();
  const errors = [];
  const rows = env.mapNewAnalyticsUpload([
    row(),                                        // 1: valid
    row({ 'التاريخ والوقت': 'bad-date' }),         // 2: bad date
    row({ 'قبض': 'abc' }),                         // 3: bad amount
    { 'قبض': '1' }                                 // 4: missing columns
  ], errors);
  assert.equal(rows.length, 1);
  assert.deepEqual(errors.map(e => e.row), [2, 3, 4]);
  assert.match(errors[0].reason, /تاريخ/);
  assert.match(errors[1].reason, /مبلغ/);
  assert.match(errors[2].reason, /أعمدة/);
});

test('upload mapping still throws on the first bad row without an error sink', () => {
  const env = load();
  assert.throws(() => env.mapNewAnalyticsUpload([row(), row({ 'قبض': 'abc' })]), /row:2/);
});

test('archive rows map to the guarded upload shape', () => {
  const env = load();
  const mapped = env.archiveRowToUploadRow({ 'رقم السند': '1', 'اسم الفرع': 'أ', 'تسلسل الفرع': '2', 'التاريخ والوقت': '2026-01-15T10:30:00', 'قبض': '100', 'صرف': '0', 'البــيـان': 'x' });
  assert.equal(mapped.voucher_no, '1');
  assert.equal(mapped.inflow, 100);
  assert.equal(mapped.outflow, 0);
  assert.match(mapped.txn_date, /^2026-01-15T/);
  assert.throws(() => env.archiveRowToUploadRow({ 'التاريخ والوقت': '2026-01-15T10:30:00' }), /required/);
});
