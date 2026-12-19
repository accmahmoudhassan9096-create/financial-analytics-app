const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const js = fs.readFileSync(new URL('file:' + __dirname + '/../public/extra-reports.js'), 'utf8');

const fixture = () => ({ now: [
  { 'التاريخ والوقت': '2026-01-10T10:00:00', 'اسم العميل': 'أحمد علي', 'هوية العميل': '1023', 'رقم اللوحة': 'أ ب ج 1', 'قبض': '100', 'صرف': '20', 'طريقة الدفع': 'كاش', 'الحالة المالية': 'مستحق القبض', 'اسم الفرع': 'الرياض', 'رقم السند': '1', 'نوع الحركة': 'إيراد', 'البــيـان': 'إيجار' },
  { 'التاريخ والوقت': '2026-01-11T10:00:00', 'اسم العميل': 'أحمد علي', 'هوية العميل': '1023', 'رقم اللوحة': 'أ ب ج 1', 'قبض': '50', 'صرف': '5', 'طريقة الدفع': 'شبكة', 'الحالة المالية': 'مقبوض', 'اسم الفرع': 'الرياض', 'رقم السند': '2', 'نوع الحركة': 'إيراد', 'البــيـان': 'إيجار' },
  { 'التاريخ والوقت': '2026-02-01T10:00:00', 'اسم العميل': 'سارة محمد', 'هوية العميل': '2050', 'رقم اللوحة': 'د هـ و 2', 'قبض': '30', 'صرف': '90', 'طريقة الدفع': 'تحويل بنكي', 'الحالة المالية': 'مستحق الدفع', 'اسم الفرع': 'جدة', 'رقم السند': '3', 'نوع الحركة': 'مصروف', 'البــيـان': 'صيانة' }
] });

const load = (data) => {
  const els = {};
  const el = id => (els[id] ||= { id, innerHTML: '', textContent: '', value: '', style: {} });
  const env = {
    window: {},
    document: { getElementById: el, createElement: () => ({ style: {}, appendChild() {}, remove() {} }), body: { appendChild() {} } },
    getActiveDataset: () => data.now,
    extractRowDate: r => {
      const d = String(r['التاريخ والوقت'] || '').slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(d) ? { fullDate: d, yearMonth: d.slice(0, 7) } : null;
    },
    Intl, Blob: function () {}, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
    setTimeout() {}, console
  };
  vm.createContext(env);
  vm.runInContext(js, env);
  return { env, els, reports: env.window.ExtraReports };
};

test('plate profitability groups rows per plate and orders by net profit', () => {
  const { reports, els } = load(fixture());
  reports.renderPlateProfit();
  const html = els['pp-result'].innerHTML;
  const a = html.indexOf('أ ب ج 1'), b = html.indexOf('د هـ و 2');
  assert.ok(a !== -1 && b !== -1);
  assert.ok(a < b, 'the profitable plate must come first');
  assert.match(els['pp-status'].textContent, /2/);
});

test('payment mix buckets methods per branch', () => {
  const { reports, els } = load(fixture());
  reports.renderPaymentMix();
  const html = els['pm-result'].innerHTML;
  assert.match(html, /الرياض/);
  assert.match(html, /جدة/);
  assert.match(html, /الإجمالي/);
  assert.match(els['pm-result-status'].textContent, /2/);
});

test('aging counts receivable and payable rows into the right buckets', () => {
  const { reports, els, env } = load(fixture());
  env.document.getElementById('ag-asof').value = '2026-06-30';
  reports.renderAging();
  const html = els['ag-result'].innerHTML;
  assert.match(html, /\+90/);
  assert.match(els['ag-status'].textContent, /2/);
});

test('customer statement searches by name and reports the summary', () => {
  const { reports, els, env } = load(fixture());
  env.document.getElementById('cs-query').value = 'أحمد';
  reports.renderCustomerStatement();
  assert.match(els['cs-status'].textContent, /2/);
  assert.match(els['cs-result'].innerHTML, /الرياض/);
  env.document.getElementById('cs-query').value = 'غير موجود';
  reports.renderCustomerStatement();
  assert.match(els['cs-status'].textContent, /لا توجد/);
});
