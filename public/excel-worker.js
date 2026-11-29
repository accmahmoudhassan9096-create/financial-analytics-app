/* Off-thread Excel & XML parser Web Worker for Financial Analytics */
importScripts('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');

function findBestSheetNameWorker(workbook) {
  if (!workbook || !workbook.SheetNames || workbook.SheetNames.length === 0) return null;
  if (workbook.SheetNames.length === 1) return workbook.SheetNames[0];
  let bestName = workbook.SheetNames[0];
  let maxRows = -1;
  for (const name of workbook.SheetNames) {
    const s = workbook.Sheets[name];
    if (!s || !s['!ref']) continue;
    const range = XLSX.utils.decode_range(s['!ref']);
    const count = (range.e.r - range.s.r + 1) * (range.e.c - range.s.c + 1);
    if (count > maxRows) { maxRows = count; bestName = name; }
  }
  return bestName;
}

function findHeaderRowIndexWorker(aoa) {
  let bestIdx = 0;
  let maxScore = -1;
  const keywords = ['رقم السند', 'التاريخ', 'الفرع', 'اسم الفرع', 'قبض', 'صرف', 'نوع الحركة', 'رقم اللوحة', 'اللوحة', 'اسم العميل', 'البيان', 'السعر', 'يومي', 'الحالة'];
  for (let r = 0; r < Math.min(25, aoa.length); r++) {
    const row = aoa[r] || [];
    let score = 0;
    let nonEmpty = 0;
    for (let c = 0; c < row.length; c++) {
      const val = String(row[c] || '').trim();
      if (!val) continue;
      nonEmpty++;
      for (const kw of keywords) {
        if (val.includes(kw)) { score += 10; break; }
      }
    }
    score += nonEmpty;
    if (score > maxScore) { maxScore = score; bestIdx = r; }
  }
  return bestIdx;
}

self.onmessage = function (e) {
  const { id, buffer } = e.data || {};
  try {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheetName = findBestSheetNameWorker(workbook);
    if (!sheetName) {
      self.postMessage({ id, records: [] });
      return;
    }
    const sheet = workbook.Sheets[sheetName];
    const previewAoa = XLSX.utils.sheet_to_json(sheet, { header: 1, range: 0, defval: '' }).slice(0, 25);
    const headerIdx = findHeaderRowIndexWorker(previewAoa);
    let records = XLSX.utils.sheet_to_json(sheet, { range: headerIdx, defval: '' });
    if (!records || records.length === 0) {
      const sName = workbook.SheetNames[0];
      records = XLSX.utils.sheet_to_json(workbook.Sheets[sName], { defval: '' });
    }
    self.postMessage({ id, records: records || [] });
  } catch (err) {
    self.postMessage({ id, error: err && err.message ? err.message : String(err) });
  }
};
