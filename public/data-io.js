// data-io.js — وحدة إدخال/إخراج البيانات: محرك الجداول والرفع وSupabase (app.js 6587-6949، 9245-9606).
// Data-IO module: sheet engine, file upload, Supabase sync and init. Source: app.js lines 6587-6949, 9245-9606.
// ===================== HIGH-SPEED SHEET & HEADER DETECTION ENGINE =====================
  function findBestSheetName(workbook) {
    if (!workbook || !workbook.SheetNames || workbook.SheetNames.length === 0) return null;
    if (workbook.SheetNames.length === 1) return workbook.SheetNames[0];

    let bestName = workbook.SheetNames[0];
    let maxRows = -1;

    for (const sName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sName];
      if (!sheet || !sheet['!ref']) continue;
      try {
        const range = XLSX.utils.decode_range(sheet['!ref']);
        const rowCount = range.e.r - range.s.r + 1;
        if (rowCount > maxRows) {
          maxRows = rowCount;
          bestName = sName;
        }
      } catch (e) {
        if (maxRows === -1) bestName = sName;
      }
    }
    return bestName;
  }

  function findHeaderRowIndex(aoa) {
    let bestIdx = 0;
    let maxScore = -1;

    for (let r = 0; r < Math.min(25, aoa.length); r++) {
      const row = aoa[r] || [];
      const nonEmptyCells = row.filter(c => c !== undefined && c !== null && String(c).trim() !== '');
      if (nonEmptyCells.length < 2) continue;

      let score = 0;
      const rowStr = nonEmptyCells.map(c => String(c).trim().toLowerCase()).join(' ');

      // Daily operations keywords
      if (/سند|voucher|receipt/i.test(rowStr)) score += 4;
      if (/تاريخ|وقت|date|time/i.test(rowStr)) score += 3;
      if (/فرع|branch/i.test(rowStr)) score += 3;
      if (/قبض|صرف|debit|credit|amount|مبلغ/i.test(rowStr)) score += 4;
      if (/لوحة|لوحه|مركبة|مركبه|سيارة|سياره|plate|vehicle|car/i.test(rowStr)) score += 4;
      if (/عميل|زبون|customer|client/i.test(rowStr)) score += 2;
      if (/عقد|عقود|contract/i.test(rowStr)) score += 3;
      if (/بيان|ملاحظات|note|desc/i.test(rowStr)) score += 2;
      if (/طريقة|دفع|payment/i.test(rowStr)) score += 2;

      // Fleet & vehicle keywords
      if (/موديل|طراز|نوع|model|make/i.test(rowStr)) score += 3;
      if (/فئة|فئه|category|class/i.test(rowStr)) score += 3;
      if (/حالة|حاله|وضع|status|state/i.test(rowStr)) score += 3;
      if (/إيجار|ايجار|يومي|سعر|rate|rent|price/i.test(rowStr)) score += 3;
      if (/فحص|تأمين|تامين|استمارة|استماره|رخصة|رخصه|تشغيل/i.test(rowStr)) score += 3;
      if (/هيكل|شاسيه|vin/i.test(rowStr)) score += 3;
      if (/عداد|كيلو|km|odometer/i.test(rowStr)) score += 2;
      if (/سنة|صنع|year/i.test(rowStr)) score += 2;

      if (score > maxScore) {
        maxScore = score;
        bestIdx = r;
      }
    }

    return maxScore >= 2 ? bestIdx : 0;
  }

  function parseWorkbookToRecords(workbook) {
    const sheetName = findBestSheetName(workbook);
    if (!sheetName) return [];
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return [];

    // Scan first 25 rows for instant header detection
    const previewAoa = XLSX.utils.sheet_to_json(sheet, { header: 1, range: 0, defval: '' }).slice(0, 25);
    const headerIdx = findHeaderRowIndex(previewAoa);

    // Parse the entire sheet directly from the detected header row in one native compiled pass
    const records = XLSX.utils.sheet_to_json(sheet, { range: headerIdx, defval: '' });
    if (!records || records.length === 0) return [];

    const cleanRecords = [];
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const vals = Object.values(r);
      const nonEmpties = vals.filter(c => c !== undefined && c !== null && String(c).trim() !== '');
      if (nonEmpties.length === 0) continue;
      const rowStr = nonEmpties.map(c => String(c).trim()).join(' ');
      if (rowStr.includes('المجموع') || rowStr.includes('الإجمالي') || rowStr.includes('الاجمالي') || /^(total|sum)/i.test(rowStr)) {
        continue;
      }
      cleanRecords.push(r);
    }
    return cleanRecords;
  }

  let _excelWorkerInstance = null;
  let _excelWorkerReqId = 0;

  function parseExcelBufferWithWorker(buffer) {
    return new Promise((resolve, reject) => {
      if (typeof Worker === 'undefined' || (typeof location !== 'undefined' && location.protocol === 'file:')) {
        return reject(new Error('worker_unavailable'));
      }
      try {
        if (!_excelWorkerInstance) {
          _excelWorkerInstance = new Worker('excel-worker.js?v=4.3.1');
        }
        const reqId = ++_excelWorkerReqId;
        const onMsg = (ev) => {
          if (!ev.data || ev.data.id !== reqId) return;
          _excelWorkerInstance.removeEventListener('message', onMsg);
          _excelWorkerInstance.removeEventListener('error', onErr);
          if (ev.data.error) reject(new Error(ev.data.error));
          else resolve(ev.data.records || []);
        };
        const onErr = (err) => {
          _excelWorkerInstance.removeEventListener('message', onMsg);
          _excelWorkerInstance.removeEventListener('error', onErr);
          reject(err);
        };
        _excelWorkerInstance.addEventListener('message', onMsg);
        _excelWorkerInstance.addEventListener('error', onErr);
        _excelWorkerInstance.postMessage({ id: reqId, buffer });
      } catch (err) {
        reject(err);
      }
    });
  }

  function readFileAsRecords(file) {
    return new Promise((resolve) => {
      if (!/\.(xlsx|xls|xml|csv|txt)$/i.test(file.name)) {
        return resolve({ name: file.name, records: [], error: 'نوع الملف غير مدعوم' });
      }
      const reader = new FileReader();
      reader.onload = async function(evt) {
        try {
          const buffer = evt.target.result;
          const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
          let sampleText = '';
          try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (e) {}

          if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
            const fullText = new TextDecoder('utf-8').decode(buffer);
            const xmlRecords = parseSpreadsheetMLRecordsOnly(fullText);
            return resolve({ name: file.name, records: xmlRecords });
          }

          try {
            const workerRecords = await parseExcelBufferWithWorker(buffer);
            if (workerRecords && workerRecords.length > 0) {
              return resolve({ name: file.name, records: workerRecords });
            }
          } catch (wErr) {
            // Fallback seamlessly to main-thread parsing (e.g., on file:// protocol)
          }
          const workbook = XLSX.read(buffer, { type: 'array' });
          let json = parseWorkbookToRecords(workbook);
          if (!json || json.length === 0) {
            const sName = workbook.SheetNames[0];
            json = XLSX.utils.sheet_to_json(workbook.Sheets[sName], { defval: '' });
          }
          resolve({ name: file.name, records: json || [] });
        } catch (err) {
          resolve({ name: file.name, records: [], error: err.message });
        }
      };
      reader.onerror = () => resolve({ name: file.name, records: [], error: 'تعذر قراءة الملف' });
      reader.readAsArrayBuffer(file);
    });
  }

  function parseSpreadsheetMLRecordsOnly(xmlStr) {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlStr, "text/xml");
      const rows = xmlDoc.getElementsByTagName("Row");
      if (rows.length === 0) return [];

      let headerIdx = 0;
      let headers = [];

      for (let r = 0; r < Math.min(15, rows.length); r++) {
        const cells = rows[r].children;
        const tempHeaders = [];
        for (let c = 0; c < cells.length; c++) {
          const val = cells[c].textContent.trim();
          if (val) tempHeaders.push(val);
        }
        const tempStr = tempHeaders.join(' ').toLowerCase();
        if (/سند|تاريخ|فرع|قبض|لوحة|لوحه|plate|ايجار|موديل|فئة|مبلغ/.test(tempStr)) {
          headerIdx = r;
          break;
        }
      }

      const hCells = rows[headerIdx].children;
      let colPos = 0;
      for (let i = 0; i < hCells.length; i++) {
        const cell = hCells[i];
        if (cell.getAttribute("ss:Index")) {
          colPos = parseInt(cell.getAttribute("ss:Index")) - 1;
        }
        const text = cell.textContent.trim();
        headers[colPos] = text || `Col_${colPos + 1}`;
        colPos++;
      }

      for (let i = 0; i < headers.length; i++) {
        if (!headers[i]) headers[i] = `Col_${i + 1}`;
      }

      const records = [];
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const cells = rows[r].children;
        if (cells.length === 0) continue;
        const rowObj = {};
        let colIdx = 0;
        let hasData = false;

        for (let c = 0; c < cells.length; c++) {
          const cell = cells[c];
          if (cell.getAttribute("ss:Index")) {
            colIdx = parseInt(cell.getAttribute("ss:Index")) - 1;
          }
          const val = cell.textContent.trim();
          if (val) hasData = true;
          if (colIdx < headers.length) {
            rowObj[headers[colIdx]] = val;
          }
          colIdx++;
        }
        if (hasData) records.push(rowObj);
      }
      return records;
    } catch (e) {
      console.warn("Fast XML parse error:", e);
      return [];
    }
  }

  async function handleFileSelect(e) {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      await processFilesBatch(files);
    }
    e.target.value = ''; // Always reset so re-uploading triggers onchange
  }

  async function processFilesBatch(files) {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    if (!hasAnalyticsOwnerSession()) return;
    if (!files || files.length === 0) return;
    const validFiles = files.filter(f => /\.(xlsx|xls|xml|csv|txt)$/i.test(f.name));
    if (validFiles.length === 0) {
      showToast('نوع الملفات المحددة غير مدعوم. اختر Excel أو XML أو CSV.', 'error');
      return;
    }

    const btn = document.getElementById('btn-upload-daily');
    const label = document.getElementById('btn-daily-label');
    const icon = document.getElementById('btn-daily-icon');
    if (btn) {
      btn.style.background = 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)';
      if (icon) icon.className = 'fa-solid fa-spinner fa-spin';
      const tipText = `جارٍ معالجة ${validFiles.length} ملف...`;
      if (label) {
        label.innerText = tipText;
        label.style.display = 'none';
      }
      btn.setAttribute('data-tooltip', tipText);
      btn.title = tipText;
    }

    if (validFiles.length === 1) {
      processFile(validFiles[0]);
      return;
    }

    showToast(`جارٍ قراءة ودمج ${validFiles.length} ملف دفعة واحدة، يرجى الانتظار ثوانٍ...`, 'info', 7000);

    let allNewRecords = [];
    let successCount = 0;
    for (let f of validFiles) {
      try {
        const res = await readFileAsRecords(f);
        if (res.records && res.records.length > 0) {
          allNewRecords = allNewRecords.concat(res.records);
          successCount++;
        }
      } catch (err) {
        console.warn('Error reading batch file:', f.name, err);
      }
    }

    if (allNewRecords.length === 0) {
      showToast('لم يتم العثور على أي حركات صالحة في الملفات المحددة.', 'error');
      if (btn && icon) {
        btn.style.background = '';
        icon.className = 'fa-solid fa-file-excel';
      }
      return;
    }

    await mergeAndStoreDailyTransactions(allNewRecords, `${successCount} ملفات مجمعة`);
  }

function processFile(file) {
    if (!hasAnalyticsOwnerSession()) return;
    if (!/\.(xlsx|xls|xml|csv|txt)$/i.test(file.name)) { 
      showToast('نوع الملف غير مدعوم. اختر Excel أو XML أو CSV.', 'error'); 
      return; 
    }

    showToast(`جارِ قراءة ومعالجة الملف السريعة (${file.name})...`, 'info', 4000);
    Stethoscope.log(`بدء قراءة ومعالجة الملف اليومي: ${file.name}`);

    const reader = new FileReader();
    reader.onload = async function(evt) {
      try {
        const buffer = evt.target.result;

        // Check if file is XML SpreadsheetML (starts with <?xml or contains <Workbook)
        const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
        let sampleText = '';
        try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (e) {}

        if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
          const fullText = new TextDecoder('utf-8').decode(buffer);
          await parseSpreadsheetMLText(fullText, true, file.name);
          return;
        }

        // Standard Excel or CSV (Lightning-fast without cellDates)
        const workbook = XLSX.read(buffer, { type: 'array' });
        let json = parseWorkbookToRecords(workbook);

        // Fallback: if parseWorkbookToRecords returned 0 rows, use classic sheet_to_json
        if (!json || json.length === 0) {
          const sName = workbook.SheetNames[0];
          json = XLSX.utils.sheet_to_json(workbook.Sheets[sName], { defval: '' });
        }

        if (!json || json.length === 0) {
          showToast('الملف المرفوع فارغ أو لا يحتوي على صفوف حركات صالحة.', 'error');
          Stethoscope.log('فشل قراءة الملف اليومي: لا توجد حركات', 'error');
          return;
        }

        await mergeAndStoreDailyTransactions(json, file.name);
      } catch (err) {
        console.error('Error processing uploaded file:', err);
        Stethoscope.log(`خطأ أثناء معالجة ملف العمليات: ${err.message}`, 'error');
        showToast('خطأ أثناء قراءة ملف الحركات: ' + err.message + ' (يمكنك استخدام سماعة الطبيب 🩺 لتشخيصه)', 'error', 9000);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  // SpreadsheetML XML Parser
  async function parseSpreadsheetMLText(xmlStr, isFileUpload = false, fileName = '') {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlStr, "text/xml");
      const rows = xmlDoc.getElementsByTagName("Row");

      if (rows.length === 0) return;

      const headerCells = rows[0].getElementsByTagName("Cell");
      const headers = [];
      for (let i = 0; i < headerCells.length; i++) {
        const data = headerCells[i].getElementsByTagName("Data")[0];
        headers.push(data ? data.textContent.trim() : `Col_${i+1}`);
      }

      const records = [];
      for (let r = 1; r < rows.length; r++) {
        const cells = rows[r].getElementsByTagName("Cell");
        const rowObj = {};
        let colIdx = 0;

        for (let c = 0; c < cells.length; c++) {
          const cell = cells[c];
          if (cell.getAttribute("ss:Index")) {
            colIdx = parseInt(cell.getAttribute("ss:Index")) - 1;
          }
          const data = cell.getElementsByTagName("Data")[0];
          const val = data ? data.textContent.trim() : "";
          if (colIdx < headers.length) {
            rowObj[headers[colIdx]] = val;
          }
          colIdx++;
        }
        records.push(rowObj);
      }

      if (isFileUpload) {
        await mergeAndStoreDailyTransactions(records, fileName || 'ملف XML');
      } else {
        processRawJsonData(records, true);
      }
    } catch (err) {
      console.error("XML parse error", err);
    }
  }


  // ===================== SUPABASE INTEGRATION =====================
  const DEFAULT_SUPABASE_URL = 'https://tijugxjcyfkdoifkniri.supabase.co';
  const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_x_GdWf6RQK-MGud1meWThg_roCXkmVM';

  // Excel engine is loaded on first use so the initial page stays light.
  let _xlsxPromise = null;
  function ensureXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (_xlsxPromise) return _xlsxPromise;
    _xlsxPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
      s.async = true;
      s.onload = () => (window.XLSX ? resolve(window.XLSX) : reject(Error('XLSX missing')));
      s.onerror = () => reject(Error('XLSX load failed'));
      document.head.appendChild(s);
    }).catch(err => {
      _xlsxPromise = null;
      if (typeof showToast === 'function') showToast('تعذر تحميل محرك Excel. تحقق من الإنترنت وحاول تاني.', 'error');
      throw err;
    });
    return _xlsxPromise;
  }
  window.ensureXLSX = ensureXLSX;
  let supabaseClient = null;

  function normalizeSupabaseUrl(raw) {
    return String(raw || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  }

  function isMissingSupabaseTableError(err) {
    if (!err) return false;
    const msg = String(err.message || '');
    return err.code === '42P01' || err.code === 'PGRST205' ||
      msg.includes('relation "public.financial_transactions" does not exist') ||
      msg.includes('Could not find the table');
  }

  async function initSupabase() {
    if (!supabaseClient && window.supabase) {
      supabaseClient = window.supabase.createClient(DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY, { auth: { flowType: 'pkce' } });
      window.supabaseClient = supabaseClient;
    }
    return supabaseClient;
  }

  async function checkSupabaseTableStatus(url, key) {
    if (!supabaseClient) return;
    try {
      const { data, error } = await supabaseClient.from('financial_transactions').select('id').limit(1);
      if (!error) {
        updateSupabasePill(true, '🟢 متصل بـ Supabase');
      } else if (isMissingSupabaseTableError(error)) {
        updateSupabasePill(true, '⚠️ Supabase: مطلوب إنشاء الجدول', true);
      } else {
        updateSupabasePill(false, '⚠️ تعذر الاتصال بـ Supabase');
      }
    } catch (e) {
      updateSupabasePill(false);
    }
  }

  function updateSupabasePill(connected, text, hasWarning = false) {
    const pill = document.getElementById('supabase-pill');
    const txt = document.getElementById('supabase-status-text');
    if (!pill || !txt) return;
    if (connected) {
      pill.classList.add('connected');
      if (hasWarning) {
        pill.style.background = '#fef3c7';
        pill.style.borderColor = '#f59e0b';
        pill.style.color = '#b45309';
      } else {
        pill.style.background = '';
        pill.style.borderColor = '';
        pill.style.color = '';
      }
      txt.innerText = text || '🟢 متصل بـ Supabase';
    } else {
      pill.classList.remove('connected');
      pill.style.background = '';
      pill.style.borderColor = '';
      pill.style.color = '';
      txt.innerText = text || '⚡ ربط Supabase';
    }
  }

  function openSupabaseModal() {
    const modal = document.getElementById('supabase-modal');
    if (modal) modal.style.display = 'flex';
  }

  function closeSupabaseModal() {
    document.getElementById('supabase-modal').style.display = 'none';
  }

  function closeSupabaseModalOnOverlay(e) {
    if (e.target.id === 'supabase-modal') {
      closeSupabaseModal();
    }
  }

  async function saveAndTestSupabaseConfig() {
    const status = document.getElementById('sb-test-status');
    if (!status) return;
    status.style.display = 'block';
    status.innerText = 'المنصة مرتبطة بمشروع التحليل المعتمد. لا يمكن تغيير وجهة البيانات من هذه الشاشة.';
    if (isUserAuthenticated()) await checkSupabaseTableStatus();
  }

  // Pause cloud writes until uploads can be retried without copying the archive.
  async function saveToSupabase(isAuto = false) {
    if (!isAuto) showToast('الحفظ السحابي موقوف مؤقتًا. رفع الملفات على هذا الجهاز ما زال متاحًا.', 'info');
    return false;
  }

  // Review release only: enabling this and installing the database function are separate approvals.
  const ANALYTICS_UPLOAD_ENABLED = true;
  const ANALYTICS_UPLOAD_MAX_BYTES = 20 * 1024 * 1024;
  let analyticsUploadBusy = false;

  function spreadsheetAmount(value) {
    if (value == null || String(value).trim() === '') return 0;
    const text = String(value).trim();
    if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) throw Error('amount');
    const num = Number(text.replaceAll(',', ''));
    if (!Number.isFinite(num) || Math.abs(num) >= 1e13) throw Error('amount');
    return num;
  }

  function spreadsheetTimestamp(value) {
    if (typeof value === 'number') {
      if (!Number.isFinite(value) || value < 36526 || value >= 73416) throw Error('date');
      const serial = new Date(Math.round((value - 25569) * 86400000));
      value = serial.toISOString().slice(0,-1);
    }
    const text = String(value ?? '').trim();
    const match = /^(20\d{2}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)(Z|[+-]\d{2}:\d{2})?)?$/.exec(text);
    if (!match) throw Error('date');
    const day = new Date(match[1] + 'T00:00:00Z');
    if (!Number.isFinite(+day) || day.toISOString().slice(0,10) !== match[1]) throw Error('date');
    if (match[2]?.startsWith('24:')) throw Error('date');
    const instant = new Date(`${match[1]}T${match[2] || '00:00:00'}${match[3] || '+03:00'}`);
    if (!Number.isFinite(+instant) || !/^20\d\d-/.test(instant.toISOString())) throw Error('date');
    return instant.toISOString();
  }

  function mapNewAnalyticsUpload(records, errorSink) {
    if (!Array.isArray(records) || !records.length || records.length > 50000) throw Error('rows');
    const fields = [
      ['voucher_no','رقم السند',50,true], ['branch_name','اسم الفرع',150,true], ['branch_seq','تسلسل الفرع',50,true],
      ['customer_id','هوية العميل',50], ['customer_name','اسم العميل',255], ['plate_number','رقم اللوحة',50],
      ['action_type','نوع الحركة',100], ['operation_type','نوع العملية',100], ['contract_no','رقم العقد',50],
      ['payment_method','طريقة الدفع',100], ['from_account','من حساب',100], ['created_by','أضيف بواسطة',255], ['notes','البــيـان',10000]
    ];
    const rows = records.map((r, i) => {
      try {
        if (!r || typeof r !== 'object' || !Object.hasOwn(r, 'التاريخ والوقت') || !Object.hasOwn(r, 'قبض') || !Object.hasOwn(r, 'صرف')) throw Error('columns');
        const row = {txn_date: spreadsheetTimestamp(r['التاريخ والوقت']), inflow: spreadsheetAmount(r['قبض']), outflow: spreadsheetAmount(r['صرف'])};
        for (const [dest, source, max, required] of fields) {
          const raw = r[source];
          const text = raw == null ? '' : String(raw).trim();
          if ((required && !text) || Array.from(text).length > max || (raw != null && !['number','string'].includes(typeof raw))) throw Error('field');
          row[dest] = text;
        }
        return row;
      } catch (err) {
        const code = String(err && err.message || '');
        const reason = code === 'columns' ? 'أعمدة ناقصة أو غير متوقعة'
          : code === 'amount' ? 'مبلغ غير صالح'
          : code === 'date' ? 'تاريخ غير صالح'
          : code === 'field' ? 'حقل غير صالح أو أطول من المسموح'
          : 'صف غير صالح';
        if (errorSink && typeof errorSink.push === 'function') { errorSink.push({ row: i + 1, reason }); return null; }
        throw Error(`row:${i+1}`);
      }
    });
    return (errorSink && typeof errorSink.push === 'function') ? rows.filter(Boolean) : rows;
  }

  // Cloud upload handles the validated office export only. Other imports stay local.
  function parseOfficeAnalyticsExport(buffer) {
    const xml = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    const ns = 'urn:schemas-microsoft-com:office:spreadsheet';
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('layout');
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const workbook = doc.documentElement;
    const direct = (node, type) => Array.from(node.children).filter(c => c.localName === type && c.namespaceURI === ns);
    if (!workbook || workbook.localName !== 'Workbook' || workbook.namespaceURI !== ns) throw Error('layout');
    const sheets = direct(workbook, 'Worksheet');
    if (sheets.length !== 1) throw Error('layout');
    const tables = direct(sheets[0], 'Table');
    if (tables.length !== 1) throw Error('layout');
    const rows = direct(tables[0], 'Row');
    if (rows.length < 2 || rows.length > 50001) throw Error('layout');
    const formatOf = new Map(direct(workbook, 'Styles').flatMap(node => direct(node, 'Style')).map(st => [st.getAttributeNS(ns, 'ID'), st]));
    const identifier = new Set(['رقم السند','تسلسل الفرع','هوية العميل','رقم اللوحة','رقم العقد']);
    const required = ['رقم السند','اسم الفرع','تسلسل الفرع','التاريخ والوقت','قبض','صرف'];
    const expected = [...required,'هوية العميل','اسم العميل','رقم اللوحة','نوع الحركة','نوع العملية','رقم العقد','طريقة الدفع','من حساب','أضيف بواسطة','البــيـان'];
    let headers;
    const records = [];
    for (const row of rows) {
      if (row.hasAttributeNS(ns, 'Span') || row.hasAttributeNS(ns, 'StyleID')) throw Error('layout');
      const rec = Object.create(null);
      const columns = [];
      let col = 0;
      for (const cell of direct(row, 'Cell')) {
        if (cell.hasAttributeNS(ns, 'Formula') || cell.hasAttributeNS(ns, 'MergeAcross') || cell.hasAttributeNS(ns, 'MergeDown')) throw Error('layout');
        const index = cell.hasAttributeNS(ns, 'Index') ? cell.getAttributeNS(ns, 'Index') : null;
        if (index !== null && (!/^[1-9]\d*$/.test(index) || Number(index) <= col || Number(index) > 256)) throw Error('layout');
        col = index === null ? col + 1 : Number(index);
        if (col > 256) throw Error('layout');
        const data = direct(cell, 'Data');
        if (data.length > 1) throw Error('layout');
        const type = data[0]?.getAttributeNS(ns, 'Type');
        const value = (data[0]?.textContent || '').trim();
        if (type === 'Error') throw Error('layout');
        if (!headers) { columns[col] = value; continue; }
        if (!headers[col]) { if (value) throw Error('layout'); continue; }
        if (identifier.has(headers[col]) && value) {
          if (type === 'Number') {
            const styleId = cell.getAttributeNS(ns, 'StyleID');
            const sty = formatOf.get(styleId);
            const styledNumber = sty && (sty.hasAttributeNS(ns, 'Parent') || direct(sty, 'NumberFormat').some(f => {
              const fmt = f.getAttributeNS(ns, 'Format');
              return fmt && fmt !== 'General';
            }));
            if (!/^-?\d{1,15}$/.test(value) || (styleId && !sty) || styledNumber) throw Error('layout');
          } else if (type !== 'String') throw Error('layout');
        }
        if (headers[col] === 'التاريخ والوقت' && value && !['String','DateTime'].includes(type)) throw Error('layout');
        if (['قبض','صرف'].includes(headers[col]) && value && !['Number','String'].includes(type)) throw Error('layout');
        rec[headers[col]] = value;
      }
      if (!headers) {
        const named = columns.filter(Boolean);
        if (new Set(named).size !== named.length || !expected.every(h => named.includes(h))) throw Error('layout');
        headers = columns;
      } else if (Object.values(rec).some(Boolean)) {
        // Defaults for genuinely empty cells, without accepting a missing header.
        for (const h of required) if (!Object.hasOwn(rec,h)) rec[h] = '';
        records.push(rec);
      }
    }
    return records;
  }

  async function handleNewAnalyticsUpload(event) {
    const input = event.currentTarget;
    const status = document.getElementById('analytics-upload-status');
    const state = text => { if (status) status.textContent = text; };
    const admin = () => getActiveSessionUser()?.role === 'admin' ? getActiveSessionUser()?.id : null;
    if (!ANALYTICS_UPLOAD_ENABLED || analyticsUploadBusy || !admin() || input.files?.length !== 1) {
      input.value = ''; return;
    }
    const owner = admin();
    const file = input.files[0];
    analyticsUploadBusy = true;
    input.disabled = true;
    try {
      if (file.size > ANALYTICS_UPLOAD_MAX_BYTES) { state('حجم الملف أكبر من الحد المسموح. لم يتم إرسال أي حركة.'); return; }
      let records;
      try {
        records = /\.(xls|xml)$/i.test(file.name) ? parseOfficeAnalyticsExport(await file.arrayBuffer()) : null;
      } catch (_) {
        state('تعذر التحقق من تنسيق ملف التصدير الأصلي. لم يتم إرسال أي حركة.'); return;
      }
      if (!records?.length) { state('اختر ملف التصدير الأصلي (.xls أو .xml) الذي يحتوي على شيت واحد. لم يتم إرسال أي حركة.'); return; }
      const rowErrors = [];
      const rows = mapNewAnalyticsUpload(records, rowErrors);
      if (rowErrors.length) {
        state(`الملف فيه ${rowErrors.length} صف غير صالح — لم يتم إرسال أي حركة.`);
        offerUploadErrorReport(rowErrors);
        return;
      }
      if (new TextEncoder().encode(JSON.stringify(rows)).length > ANALYTICS_UPLOAD_MAX_BYTES) {
        state('حجم البيانات أكبر من الحد المسموح. لم يتم إرسال أي حركة.'); return;
      }
      if (admin() !== owner || !supabaseClient) return;
      const dates = rows.map(r => r.txn_date).sort();
      const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
      const inflowSum = rows.reduce((s, r) => s + r.inflow, 0);
      const outflowSum = rows.reduce((s, r) => s + r.outflow, 0);
      const preview = `حفظ ${rows.length.toLocaleString('en-US')} حركة من هذا الملف فقط في قاعدة بيانات التحليل؟\n\n` +
        `الفترة: ${dates[0].slice(0, 10)} → ${dates[dates.length - 1].slice(0, 10)}\n` +
        `إجمالي قبض: ${money.format(Math.round(inflowSum * 100) / 100)}\n` +
        `إجمالي صرف: ${money.format(Math.round(outflowSum * 100) / 100)}`;
      if (!confirm(preview)) {
        state('أُلغي الحفظ. لم يتم إرسال أي حركة.'); return;
      }
      if (admin() !== owner) return;
      state('جارٍ التحقق من الملف وحفظه في السحابة...');
      const {data, error} = await supabaseClient.rpc('submit_analytics_upload', { p_rows: rows });
      if (admin() !== owner) return;
      if (error) { state('تعذر تأكيد الحفظ. احتفظ بالملف وأعد رفعه كما هو؛ إعادة نفس الملف لا تكرر الحركات.'); return; }
      if (data?.status === 'saved' && data.inserted === rows.length) {
        if (typeof logAudit === 'function') logAudit('cloud_upload', { inserted: data.inserted });
      state(`حُفظت ${data.inserted.toLocaleString('en-US')} حركة من هذا الملف في Supabase.`);
        try { await syncFromSupabase(true); } catch (_) {}
      } else if (data?.status === 'already_saved') state('حُفظ هذا الملف بالفعل. لم تُضف حركات مكررة.');
      else if (data?.status === 'overlap_needs_review') state('الملف يتداخل مع سندات موجودة. لم يُحفظ أي صف؛ راجع التداخل قبل إعادة المحاولة.');
      else if (['invalid_rows','invalid_batch','batch_size'].includes(data?.status)) state('الملف غير صالح للحفظ. لم يُحفظ أي صف.');
      else state('لم يصل تأكيد واضح. احتفظ بالملف وأعد رفعه كما هو.');
    } catch (err) {
      if (admin() === owner) {
        const invalid = /^row:(\d+)$/.exec(err.message || '');
        state(invalid ? `تحقق من تنسيق الحركة رقم ${invalid[1]} في الملف. لم يتم إرسال أي حركة.` : 'تعذر تأكيد الحفظ. احتفظ بالملف وأعد رفعه كما هو.');
      }
    } finally {
      input.value = '';
      input.disabled = !ANALYTICS_UPLOAD_ENABLED;
      analyticsUploadBusy = false;
    }
  }

  function offerUploadErrorReport(errors) {
    const status = document.getElementById('analytics-upload-status');
    if (!status || !Array.isArray(errors) || !errors.length) return;
    const csv = '\uFEFFالصف,السبب\n' + errors.map(e => e.row + ',"' + String(e.reason || '').replace(/"/g, '""') + '"').join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'upload-errors.csv';
    a.textContent = ' تنزيل تقرير الصفوف المرفوضة (CSV)';
    a.style.cssText = 'margin-inline-start:8px;color:#0284c7;font-weight:700;text-decoration:underline;cursor:pointer;';
    a.addEventListener('click', () => setTimeout(() => URL.revokeObjectURL(url), 1000));
    status.appendChild(a);
  }

  async function loadUploadReceipts() {
    const host = document.getElementById('upload-receipts-list');
    if (!host) return;
    host.textContent = 'جارٍ التحميل…';
    try {
      if (!supabaseClient) await initSupabase();
      if (!supabaseClient) throw Error('no client');
      const { data, error } = await supabaseClient.rpc('list_analytics_receipts', { p_limit: 50 });
      if (error) throw error;
      host.innerHTML = '';
      if (!Array.isArray(data) || !data.length) { host.textContent = 'لا توجد رفعات مسجلة.'; return; }
      data.forEach(r => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;';
        const right = document.createElement('span');
        right.style.fontWeight = '700';
        right.textContent = (Number(r.inserted) || 0).toLocaleString('en-US') + ' حركة — ' + (r.actor_email || 'غير معروف');
        const digest = document.createElement('code');
        digest.style.cssText = 'color:#64748b;font-size:0.7rem;direction:ltr;';
        digest.textContent = r.digest_short ? String(r.digest_short).slice(0, 12) : '';
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'ah-textbtn';
        copy.style.cssText = 'min-height:26px;padding:0 8px;font-size:0.68rem;';
        copy.textContent = 'نسخ';
        copy.title = 'نسخ بصمة الدفعة';
        copy.addEventListener('click', () => {
          const text = String(r.digest_short || '');
          if (!text) return;
          (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
            .then(() => showToast('تم نسخ بصمة الدفعة.', 'success'))
            .catch(() => showToast('تعذر النسخ من المتصفح.', 'error'));
        });
        const meta = document.createElement('div');
        meta.style.cssText = 'display:flex;align-items:center;gap:8px;';
        meta.append(digest, copy);
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0;';
        wrap.append(right, meta);
        const left = document.createElement('span');
        left.style.cssText = 'color:#64748b;font-size:0.75rem;white-space:nowrap;';
        left.textContent = r.received_at ? new Date(r.received_at).toLocaleString('ar-SA-u-nu-latn') : '—';
        row.appendChild(wrap);
        row.appendChild(left);
        host.appendChild(row);
      });
    } catch (err) {
      const msg = String(err && (err.message || err.code) || '');
      host.textContent = /function|schema cache|does not exist|PGRST202|42883/i.test(msg)
        ? 'سجل الرفعات غير مفعّل بعد: شغّل ملف supabase/migrations/2026-12-19_receipts_read_rpc.sql في Supabase.'
        : 'تعذر تحميل سجل الرفعات: ' + msg;
    }
  }
  window.loadUploadReceipts = loadUploadReceipts;

  function archiveTxnDate(r) {
    const parsed = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
    const candidates = [r['التاريخ والوقت'], r['تاريخ الحركة'], r['التاريخ'], parsed?.fullDate ? parsed.fullDate + 'T00:00:00' : ''];
    for (const c of candidates) {
      if (c === undefined || c === null || String(c).trim() === '') continue;
      try { return spreadsheetTimestamp(c); } catch (_) {}
    }
    throw Error('date');
  }

  function archiveRowToUploadRow(r) {
    const text = k => String(r?.[k] ?? '').trim();
    const row = {
      voucher_no: text('رقم السند'),
      branch_name: text('اسم الفرع'),
      branch_seq: text('تسلسل الفرع'),
      txn_date: archiveTxnDate(r),
      customer_id: text('هوية العميل'),
      customer_name: text('اسم العميل'),
      plate_number: text('رقم اللوحة'),
      action_type: text('نوع الحركة'),
      operation_type: text('نوع العملية'),
      inflow: spreadsheetAmount(r?.['قبض']),
      outflow: spreadsheetAmount(r?.['صرف']),
      contract_no: text('رقم العقد'),
      payment_method: text('طريقة الدفع'),
      from_account: text('من حساب'),
      created_by: text('أضيف بواسطة'),
      notes: text('البــيـان')
    };
    if (!row.voucher_no || !row.branch_name || !row.branch_seq) throw Error('required');
    if (Array.from(row.created_by).length > 255 || Array.from(row.notes).length > 10000) throw Error('field');
    return row;
  }

  async function pushLocalArchiveToCloud() {
    const status = document.getElementById('push-cloud-status');
    const setStatus = t => { if (status) status.textContent = t; };
    const user = getActiveSessionUser();
    if (!user || user.role !== 'admin') { showToast('الرفع للسحابة متاح للمدير فقط.', 'error'); return; }
    if (!supabaseClient) await initSupabase();
    if (!supabaseClient) { showToast('تعذر الاتصال بـ Supabase.', 'error'); return; }
    setStatus('جارٍ قراءة الأرشيف المحلي…');
    const archive = await retrieveCumulativeTransactions();
    if (!Array.isArray(archive) || !archive.length) {
      setStatus('لا يوجد أرشيف محلي على هذا الجهاز. ارفع شيت يومي أولًا.');
      showToast('لا يوجد أرشيف محلي.', 'info');
      return;
    }

    const valid = [];
    let skipped = 0;
    for (const r of archive) {
      try { valid.push(archiveRowToUploadRow(r)); } catch (_) { skipped++; }
    }
    if (!valid.length) { setStatus('كل الصفوف المحلية غير صالحة للرفع (' + skipped + '). راجع الملفات المرفوعة.'); return; }
    const msg = 'هترفع ' + valid.length.toLocaleString('en-US') + ' حركة من الأرشيف المحلي إلى Supabase' +
      (skipped ? ' (وهيتم تخطي ' + skipped + ' صف غير صالح)' : '') + '.\n\nإعادة رفع نفس البيانات لا تكرر الحركات. متأكد؟';
    if (!confirm(msg)) { setStatus('أُلغي الرفع.'); return; }

    const chunks = [];
    let current = [], currentSize = 2;
    for (const row of valid) {
      const rowSize = JSON.stringify(row).length + 1;
      if (current.length && (current.length >= 2000 || currentSize + rowSize > 8 * 1024 * 1024)) {
        chunks.push(current); current = []; currentSize = 2;
      }
      current.push(row); currentSize += rowSize;
    }
    if (current.length) chunks.push(current);

    let saved = 0, already = 0, done = 0, failure = '';
    const reasons = { overlap_needs_review: 'تداخل مع سندات موجودة', invalid_rows: 'صفوف غير صالحة', invalid_batch: 'دفعة غير صالحة', batch_size: 'حجم الدفعة غير مناسب' };
    for (const chunk of chunks) {
      setStatus('جارٍ الرفع… ' + done.toLocaleString('en-US') + ' / ' + valid.length.toLocaleString('en-US'));
      const { data, error } = await supabaseClient.rpc('submit_analytics_upload', { p_rows: chunk });
      if (error) { failure = error.message || 'خطأ في الاتصال'; break; }
      if (data?.status === 'saved') { saved += Number(data.inserted) || 0; done += chunk.length; }
      else if (data?.status === 'already_saved') { already += chunk.length; done += chunk.length; }
      else { failure = reasons[data?.status] || ('حالة غير معروفة: ' + (data?.status || '—')); break; }
    }
    const summary = 'تم الحفظ: ' + saved.toLocaleString('en-US') + ' حركة' +
      (already ? ' | موجودة مسبقًا: ' + already.toLocaleString('en-US') : '') +
      (skipped ? ' | متخطاة: ' + skipped.toLocaleString('en-US') : '') +
      (failure ? ' | توقف: ' + failure : ' | تقدر تعمل مزامنة من Supabase لعرضها');
    if (typeof logAudit === 'function') logAudit('archive_push', { saved, already, skipped, failure: failure || null });
    setStatus(summary);
    showToast(failure ? 'توقف الرفع: ' + failure : 'تم رفع الأرشيف إلى السحابة.', failure ? 'warning' : 'success');
  }
  window.pushLocalArchiveToCloud = pushLocalArchiveToCloud;

  async function runArchiveDriftCheck() {
    const status = document.getElementById('drift-status');
    const result = document.getElementById('drift-result');
    const setStatus = t => { if (status) status.textContent = t; };
    const user = getActiveSessionUser();
    if (!user || user.role !== 'admin') { showToast('فحص الانحراف متاح للمدير فقط.', 'error'); return; }
    const fromInput = document.getElementById('drift-from');
    const toInput = document.getElementById('drift-to');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    let from = fromInput?.value || '';
    let to = toInput?.value || '';
    if (!from) from = today.slice(0, 7) + '-01';
    if (!to) to = today;
    if (fromInput && !fromInput.value) fromInput.value = from;
    if (toInput && !toInput.value) toInput.value = to;
    const valid = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v + 'T00:00:00Z'));
    if (!valid(from) || !valid(to) || to < from) { showToast('حدد فترة صالحة أولًا.', 'warning'); return; }
    if ((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000 > 61) {
      showToast('أقصى فترة للفحص 62 يومًا.', 'warning'); return;
    }
    if (!supabaseClient) await initSupabase();
    if (!supabaseClient) { showToast('تعذر الاتصال بـ Supabase.', 'error'); return; }
    setStatus('جارٍ مقارنة الأرشيف المحلي بالسحابة…');
    if (result) result.innerHTML = '';
    try {
      const archive = await retrieveCumulativeTransactions();
      const local = new Map();
      (archive || []).forEach(r => {
        const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
        if (!d || !d.fullDate || d.fullDate < from || d.fullDate > to) return;
        local.set(d.fullDate, (local.get(d.fullDate) || 0) + 1);
      });
      const { data, error } = await supabaseClient.rpc('analytics_compare_sheet_days', { p_from: from, p_to: to, p_branches: null });
      if (error) throw error;
      const cloud = new Map();
      (data || []).forEach(r => { if (r && r.sheet_date) cloud.set(String(r.sheet_date), Number(r.movement_count) || 0); });
      const allDays = [...new Set([...local.keys(), ...cloud.keys()])].sort();
      const compared = allDays.map(d => {
        const l = local.get(d) || 0, c = cloud.get(d) || 0;
        return { d, l, c, diff: l - c };
      });
      const mismatch = compared.filter(x => x.diff !== 0);
      if (result) {
        result.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:0.8rem;"><thead><tr style="background:#f8fafc;border-bottom:2px solid #e2e8f0;color:#475569;">' +
          '<th style="padding:8px;text-align:right;">اليوم</th><th style="padding:8px;text-align:right;">محلي</th><th style="padding:8px;text-align:right;">Supabase</th><th style="padding:8px;text-align:right;">الفرق</th></tr></thead><tbody>' +
          (compared.length ? compared.map(x => '<tr style="border-bottom:1px solid #f1f5f9;"><td style="padding:8px;">' + x.d + '</td><td style="padding:8px;">' + x.l + '</td><td style="padding:8px;">' + x.c + '</td><td style="padding:8px;font-weight:700;color:' +
            (x.diff === 0 ? '#047857' : '#dc2626') + ';">' + (x.diff === 0 ? 'مطابق' : (x.diff > 0 ? '+' : '') + x.diff) + '</td></tr>').join('')
            : '<tr><td colspan="4" style="padding:14px;text-align:center;color:#64748b;">لا توجد حركات في الفترة على الجهاز أو السحابة.</td></tr>') +
          '</tbody></table>';
      }
      setStatus(mismatch.length ? ('فيه ' + mismatch.length + ' يوم غير متطابق — راجع الجدول.') : 'الأرشيف المحلي مطابق للسحابة في الفترة المحددة.');
      showToast(mismatch.length ? 'فيه فرق بين المحلي والسحابة.' : 'مطابق تمامًا.', mismatch.length ? 'warning' : 'success');
    } catch (err) {
      setStatus('تعذر الفحص: ' + (err.message || ''));
    }
  }
  window.runArchiveDriftCheck = runArchiveDriftCheck;

  async function logAudit(action, details) {
    try {
      if (!supabaseClient) await initSupabase();
      const user = (typeof getActiveSessionUser === 'function') ? getActiveSessionUser() : null;
      if (!supabaseClient || !user) return false;
      const { error } = await supabaseClient.from('audit_log').insert({ actor: user.id, action: String(action || ''), details: details || {} });
      return !error;
    } catch (_) { return false; }
  }
  window.logAudit = logAudit;

  function checkScheduledBackup() {
    try {
      if (!getActiveSessionUser()) return;
      const last = localStorage.getItem('fa_last_auto_backup');
      const due = !last || (Date.now() - Date.parse(last)) > 7 * 86400000;
      if (!due) return;
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (localStorage.getItem('fa_backup_reminder_day') === today) return;
      localStorage.setItem('fa_backup_reminder_day', today);
      showToast('النسخة الاحتياطية الأسبوعية مستحقة: الإعدادات ← "تصدير البيانات المحمّلة (JSON)".', 'info', 9000);
    } catch (_) {}
  }
  window.checkScheduledBackup = checkScheduledBackup;

  const archiveWindowCache = new Map();
  function openRangeArchive() {
    return new Promise((resolve,reject) => {
      const r = indexedDB.open('FinancialAnalyticsWindows',1);
      r.onupgradeneeded = () => r.result.createObjectStore('windows');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('Cache unavailable'));
    });
  }
  async function rangeArchive(key, value) {
    let db;
    try {
      db = await openRangeArchive();
      return await new Promise((resolve,reject) => {
        const tx = db.transaction('windows',value ? 'readwrite' : 'readonly');
        const st = tx.objectStore('windows');
        const req = value ? st.put(value,key) : st.get(key);
        tx.oncomplete = () => resolve(value ? true : req.result);
        tx.onabort = () => reject(tx.error);
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) { return null; }
    finally { if (db) db.close(); }
  }
  async function clearRangeArchive() {
    archiveWindowCache.clear();
    let db;
    try {
      db = await openRangeArchive();
      await new Promise(resolve => {
        const tx = db.transaction('windows', 'readwrite');
        tx.objectStore('windows').clear();
        tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
      });
    } catch (_) {} finally { if (db) db.close(); }
  }
  window.clearRangeArchive = clearRangeArchive;

  async function syncFromSupabase(_silent=false, range={}) {
    window.clearSheetComparison?.();
    if (!isUserAuthenticated() || !supabaseClient) return false;
    const from = range.from || document.getElementById('cloud-range-from')?.value;
    const to = range.to || document.getElementById('cloud-range-to')?.value;
    const parse = value => {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
      const instant = Date.parse(value + 'T00:00:00Z');
      return Number.isFinite(instant) && new Date(instant).toISOString().slice(0,10) === value ? instant : NaN;
    };
    const t0 = parse(from), t1 = parse(to);
    if (!Number.isFinite(t0 + t1) || t1 < t0 || t1 - t0 > 30 * 86400000) {
      showToast('حدد فترة صالحة لا تزيد عن 31 يومًا.', 'error'); return false;
    }
    const user = getActiveSessionUser(), generation = ++archiveLoadGeneration;
    const key = JSON.stringify(['sheet-date-v1',user.id,user.role,user.allowedBranch,from,to]);
    const stillCurrent = () => generation === archiveLoadGeneration && isUserAuthenticated() && getActiveSessionUser()?.id === user.id;
    const status = document.getElementById('cloud-range-status');
    const setStatus = text => { if (status && stillCurrent()) status.textContent=text; };
    const apply = values => {
      if (!stillCurrent()) return;
      window.isUsingSampleTransactions = false;
      window.masterOriginalData = masterOriginalData = values;
      window.globalData = globalData = values;
      window.__currentDatasetVersion = Date.now(); window.__tabRenderCache = {};
      try {
        populateGlobalFilterOptions(true); applyGlobalFilters(); updateArchiveBadge();
        return true;
      } catch (err) {
        console.warn('Analytics rendering failed', err);
        return false;
      }
    };
    const cached = archiveWindowCache.get(key) || await rangeArchive(key);
    if (!stillCurrent()) return false;
    apply(Array.isArray(cached) ? cached : []);
    setStatus(`${from} إلى ${to} | ${cached ? 'نسخة الجهاز، جارٍ التحقق من السحابة' : 'جارٍ التحميل'}`);
    try {
      const allRows = [];
      let cursor = null;
      for (;;) {
        if (!stillCurrent()) return false;
        let q=supabaseClient.from('financial_transactions').select('id,voucher_no,branch_name,branch_seq,sheet_date,txn_date,customer_id,customer_name,plate_number,action_type,operation_type,inflow,outflow,contract_no,notes,payment_method,from_account,created_by')
          .gte('sheet_date',from).lte('sheet_date',to)
          .order('id',{ascending:true}).limit(1000);
        if (cursor !== null) q=q.gt('id',cursor);
        const {data,error}=await q;
        if (error) throw error;
        if (!data?.length) break;
        if (cursor === data.at(-1).id || data.at(-1).id == null) throw new Error('Cursor not advancing');
        allRows.push(...data); cursor=data.at(-1).id;
        setStatus(`${from} إلى ${to} | جارٍ التحميل (${allRows.length.toLocaleString('en-US')})`);
        if (data.length<1000) break;
      }
      // Map back to dashboard structure
      const formatted = allRows.map(d => ({
        'رقم السند': d.voucher_no || '',
        'اسم الفرع': d.branch_name || '',
        'تسلسل الفرع': d.branch_seq || '',
        'التاريخ والوقت': d.sheet_date || '',
        _sourceTimestamp: d.txn_date || null,
        'هوية العميل': d.customer_id || '',
        'اسم العميل': d.customer_name || '',
        'رقم اللوحة': d.plate_number || '',
        'نوع الحركة': d.action_type || '',
        'نوع العملية': d.operation_type || '',
        'قبض': d.inflow || 0,
        'صرف': d.outflow || 0,
        'رقم العقد': d.contract_no || '',
        'البــيـان': d.notes || '',
        'طريقة الدفع': d.payment_method || '',
        'من حساب': d.from_account || '',
        'أضيف بواسطة': d.created_by || ''
      }));

      if (!formatted.length) {
        const localArchive = (typeof retrieveCumulativeTransactions === 'function') ? await retrieveCumulativeTransactions() : null;
        if (!stillCurrent()) return false;
        if (Array.isArray(localArchive) && localArchive.length) {
          const drawnLocal = apply(localArchive);
          setStatus(`${from} إلى ${to} | لا توجد حركات سحابية في الفترة — يُعرض الأرشيف المحلي على هذا الجهاز (${localArchive.length.toLocaleString('en-US')} حركة)`);
          return Boolean(drawnLocal);
        }
      }
      if (!stillCurrent()) return false;
      const drawn = apply(formatted);
      archiveWindowCache.clear(); archiveWindowCache.set(key,formatted);
      const saved = await rangeArchive(key,formatted);
      setStatus(`${from} إلى ${to} | ${formatted.length.toLocaleString('en-US')} حركة | ${saved ? 'محفوظة على هذا الجهاز' : 'غير محفوظة على الجهاز'}${drawn ? '' : ' | تعذر عرض بعض التقارير'}`);
      return true;
    } catch (_) {
      setStatus(`${from} إلى ${to} | ${cached ? 'تعذر التحديث، تعرض نسخة الجهاز' : 'تعذر تحميل الفترة'}`);
      return false;
    }
  }

  // Init on ready
  window.addEventListener('DOMContentLoaded', () => {
    initSupabase();
    if (isUserAuthenticated()) {
      applyUserPermissions(currentUser);
    }
  });

  

  // ===================== FULL PLATFORM JSON BACKUP & RESTORE =====================
  function exportFullPlatformBackup() {
    if (!hasAnalyticsOwnerSession()) return;
    try {
      const master = window.isUsingSampleTransactions ? [] : (typeof getActiveMasterData === 'function' ? getActiveMasterData() : (window.masterOriginalData || []));
      const fleet = Array.isArray(window.companyFleet) ? window.companyFleet : [];
      const payload = {
        app: 'financial-analytics-app',
        version: '4.3.2',
        exportedAt: new Date().toISOString(),
        transactionsCount: master.length,
        fleetCount: fleet.length,
        transactions: master.map(r => {
          const clean = Object.assign({}, r);
          delete clean._parsedDate;
          delete clean._preParsed;
          delete clean._inVal;
          delete clean._outVal;
          delete clean._branch;
          return clean;
        }),
        fleet: fleet,
        fleetExpiryHas: window.__fleetExpiryHas || null,
        theme: localStorage.getItem('fa_theme') || 'light'
      };
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `financial-analytics-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      try { localStorage.setItem('fa_last_auto_backup', new Date().toISOString()); } catch (e) {}
      if (typeof showToast === 'function') showToast(`تم تصدير النسخة الاحتياطية (${master.length} حركة + ${fleet.length} سيارة)`, 'success');
    } catch (err) {
      if (typeof showToast === 'function') showToast('تعذر تصدير النسخة الاحتياطية: ' + err.message, 'error');
    }
  }
  window.exportFullPlatformBackup = exportFullPlatformBackup;

  function importFullPlatformBackup(event) {
    const owner = getActiveSessionUser()?.id;
    if (!owner || !hasAnalyticsOwnerSession(owner)) return;
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        if (!hasAnalyticsOwnerSession(owner)) return;
        const data = JSON.parse(e.target.result);
        if (!data || data.app !== 'financial-analytics-app') {
          if (typeof showToast === 'function') showToast('ملف النسخة الاحتياطية غير صالح.', 'error');
          return;
        }
        if ((data.transactions != null && (!Array.isArray(data.transactions) || data.transactions.some(row => !row || typeof row !== 'object' || Array.isArray(row)))) ||
            (data.fleet != null && (!Array.isArray(data.fleet) || data.fleet.some(row => !row || typeof row !== 'object' || Array.isArray(row))))) {
          throw new Error('محتوى النسخة الاحتياطية غير صالح');
        }
        if (data.transactions?.length) {
          // Local restore only: do not send financial data to a remote project.
          await mergeAndStoreDailyTransactions(data.transactions, 'النسخة الاحتياطية', { source: 'backup' });
        }
        if (!hasAnalyticsOwnerSession(owner)) return;
        if (typeof showToast === 'function') showToast('دُمجت حركات النسخة محليًا. لم تتغير بيانات الأسطول.', 'success');
      } catch (err) {
        if (typeof showToast === 'function') showToast('خطأ في قراءة النسخة الاحتياطية: ' + err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }
  window.importFullPlatformBackup = importFullPlatformBackup;
