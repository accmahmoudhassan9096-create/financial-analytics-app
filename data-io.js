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
  let supabaseClient = null;

  function normalizeSupabaseUrl(raw) {
    return String(raw || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  }

  function isMissingSupabaseTableError(err) {
    if (!err) return false;
    const msg = String(err.message || '');
    return err.code === '42P01' || err.code === 'PGRST205' ||
      msg.includes('relation "public.financial_transactions" does not exist') ||
      msg.includes('Could not find the table') ||
      msg.includes('financial_transactions');
  }

  async function initSupabase() {
    let savedUrl = normalizeSupabaseUrl(localStorage.getItem('sb_project_url'));
    let savedKey = String(localStorage.getItem('sb_anon_key') || '').trim();
    if (!savedUrl || savedUrl.includes('dzildqysxdlnfsmjttjg.supabase.co')) {
      savedUrl = DEFAULT_SUPABASE_URL;
      savedKey = DEFAULT_SUPABASE_ANON_KEY;
      try {
        localStorage.setItem('sb_project_url', savedUrl);
        localStorage.setItem('sb_anon_key', savedKey);
      } catch (e) {}
    }
    if (!savedKey) savedKey = DEFAULT_SUPABASE_ANON_KEY;
    if (savedUrl && savedKey && window.supabase) {
      try {
        supabaseClient = window.supabase.createClient(savedUrl, savedKey);
        window.supabaseClient = supabaseClient;
        await checkSupabaseTableStatus(savedUrl, savedKey);
      } catch (err) {
        console.error('Supabase init error:', err);
        updateSupabasePill(false);
      }
    } else {
      updateSupabasePill(false);
    }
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
    const urlInput = document.getElementById('sb-url');
    const keyInput = document.getElementById('sb-key');
    if (urlInput) urlInput.value = localStorage.getItem('sb_project_url') || DEFAULT_SUPABASE_URL;
    if (keyInput) keyInput.value = localStorage.getItem('sb_anon_key') || DEFAULT_SUPABASE_ANON_KEY;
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

  function copySupabaseSQLCode() {
    const sql = `-- جدول العمليات والحركات المالية في Supabase
CREATE TABLE IF NOT EXISTS financial_transactions (
    id BIGSERIAL PRIMARY KEY,
    voucher_no VARCHAR(50),
    branch_name VARCHAR(150),
    branch_seq VARCHAR(50),
    txn_date TIMESTAMPTZ,
    customer_id VARCHAR(50),
    customer_name VARCHAR(255),
    plate_number VARCHAR(50),
    action_type VARCHAR(100),
    operation_type VARCHAR(100),
    financial_type VARCHAR(50),
    inflow NUMERIC(15, 2) DEFAULT 0.00,
    outflow NUMERIC(15, 2) DEFAULT 0.00,
    discount_amount NUMERIC(15, 2) DEFAULT 0.00,
    handover_amount NUMERIC(15, 2) DEFAULT 0.00,
    contract_no VARCHAR(50),
    payment_method VARCHAR(100),
    from_account VARCHAR(100),
    created_by VARCHAR(100),
    notes TEXT,
    sheet_date DATE DEFAULT CURRENT_DATE,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_txn_date ON financial_transactions (txn_date);
CREATE INDEX IF NOT EXISTS idx_branch ON financial_transactions (branch_name);
CREATE INDEX IF NOT EXISTS idx_plate ON financial_transactions (plate_number);

ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select transactions" ON financial_transactions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Allow public insert transactions" ON financial_transactions FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Allow public update transactions" ON financial_transactions FOR UPDATE TO anon, authenticated USING (true);
CREATE POLICY "Allow public delete transactions" ON financial_transactions FOR DELETE TO anon, authenticated USING (true);
`;
    navigator.clipboard.writeText(sql).then(() => {
      showToast('تم نسخ كود SQL بنجاح! الصقه في SQL Editor داخل لوحة تحكم Supabase ثم اضغط Run.', 'success', 8000);
    }).catch(() => {
      showToast('يرجى نسخ الكود من ملف supabase_schema.sql في مجلد المشروع.', 'info');
    });
  }

  async function saveAndTestSupabaseConfig() {
    let url = document.getElementById('sb-url').value.trim();
    const key = document.getElementById('sb-key').value.trim();
    const statusEl = document.getElementById('sb-test-status');

    url = url.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
    document.getElementById('sb-url').value = url;

    if (!url || !key) {
      statusEl.style.display = 'block';
      statusEl.style.color = '#ef4444';
      statusEl.innerText = '⚠️ الرجاء إدخال رابط المشروع والمفتاح بشكل صحيح.';
      return;
    }

    try {
      statusEl.style.display = 'block';
      statusEl.style.color = '#0284c7';
      statusEl.innerText = '⏳ جاري اختبار الاتصال بقاعدة بيانات Supabase...';

      const client = window.supabase.createClient(url, key);
      const { data, error } = await client.from('financial_transactions').select('id').limit(1);

      if (error) {
        if (isMissingSupabaseTableError(error)) {
          localStorage.setItem('sb_project_url', url);
          localStorage.setItem('sb_anon_key', key);
          supabaseClient = client;
          window.supabaseClient = client;
          updateSupabasePill(true, '⚠️ Supabase: مطلوب إنشاء الجدول', true);
          statusEl.style.color = '#d97706';
          statusEl.innerHTML = '⚠️ تم الاتصال بالمشروع بنجاح، لكن جدول <code>financial_transactions</code> غير موجود بعد!<br>اضغط زر "نسخ كود SQL" بالأسفل ونفذه في SQL Editor بلوحة Supabase.';
          return;
        }
        throw error;
      }

      localStorage.setItem('sb_project_url', url);
      localStorage.setItem('sb_anon_key', key);
      supabaseClient = client;
      window.supabaseClient = client;
      updateSupabasePill(true, '🟢 متصل بـ Supabase');

      statusEl.style.color = '#10b981';
      statusEl.innerText = '✅ تم الاتصال بنجاح! تم حفظ الإعدادات وتفعيل المزامنة السحابية.';
      setTimeout(() => {
        closeSupabaseModal();
      }, 1400);
    } catch (err) {
      console.error(err);
      statusEl.style.color = '#ef4444';
      statusEl.innerText = `❌ خطأ في الاتصال: ${err.message || 'تأكد من صحة الرابط ومفتاح الوصول'}`;
    }
  }

  // Save current sheet records to Supabase
  async function saveToSupabase(isAuto = false) {
    if (!supabaseClient) {
      if (!isAuto) openSupabaseModal();
      showToast('الرجاء ربط المنظومة مع Supabase أولاً عبر إدخال رابط المشروع والمفتاح.', 'error');
      return;
    }

    const currentRecords = (masterOriginalData && masterOriginalData.length > 0) ? masterOriginalData : globalData;
    if (!currentRecords || currentRecords.length === 0 || window.isUsingSampleTransactions) {
      if (!isAuto) showToast('لا توجد بيانات فعلية لحفظها. ارفع شيت العمليات اليومية أولاً.', 'error');
      return;
    }

    const btn = document.getElementById('btn-save-supabase');
    const origHTML = btn ? btn.innerHTML : '';
    if (btn) {
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
      btn.setAttribute('data-tooltip', 'Saving to Supabase / جاري الحفظ...');
      btn.disabled = true;
    }

    try {
      // Map records to database table format
      const mappedRows = currentRecords.map(r => {
        const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const note = String(r['البــيـان'] || '');
        const action = String(r['نوع الحركة'] || '');
        
        let discount = 0;
        if (action.includes('خصم') || note.includes('خصم')) {
          const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
          discount = m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
        }

        let handover = 0;
        if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
          handover = outVal;
        }

        const dObj = extractRowDate(r);
        let txnDateIso = new Date().toISOString();
        let sheetDateStr = new Date().toISOString().split('T')[0];
        if (dObj) {
          sheetDateStr = dObj.fullDate;
          txnDateIso = dObj.dateObj ? dObj.dateObj.toISOString() : txnDateIso;
        } else if (r['التاريخ والوقت']) {
          const t = new Date(r['التاريخ والوقت']);
          if (!isNaN(t.getTime())) {
            txnDateIso = t.toISOString();
            sheetDateStr = t.toISOString().split('T')[0];
          }
        }

        return {
          voucher_no: String(r['رقم السند'] || ''),
          branch_name: String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim(),
          branch_seq: String(r['تسلسل الفرع'] || ''),
          txn_date: txnDateIso,
          sheet_date: sheetDateStr,
          customer_id: String(r['هوية العميل'] || ''),
          customer_name: String(r['اسم العميل'] || ''),
          plate_number: String(r['رقم اللوحة'] || ''),
          action_type: action,
          operation_type: String(r['نوع العملية'] || ''),
          financial_type: inVal > 0 ? 'إيرادات' : (outVal > 0 ? 'مصروفات' : 'قيد إداري'),
          inflow: inVal,
          outflow: outVal,
          discount_amount: discount,
          handover_amount: handover,
          contract_no: String(r['رقم العقد'] || ''),
          payment_method: String(r['طريقة الدفع'] || ''),
          from_account: String(r['من حساب'] || ''),
          created_by: String(r['أضيف بواسطة'] || '').split('SysVR')[0].trim(),
          notes: note
        };
      });

      // Insert in chunks of 50
      const chunkSize = 50;
      let insertedCount = 0;
      for (let i = 0; i < mappedRows.length; i += chunkSize) {
        const chunk = mappedRows.slice(i, i + chunkSize);
        const { error } = await supabaseClient.from('financial_transactions').insert(chunk);
        if (error) throw error;
        insertedCount += chunk.length;
      }

      showToast(`تم الحفظ بنجاح! تم حفظ ${insertedCount.toLocaleString('en-US')} حركة مالية في Supabase.`, 'success');
    } catch (err) {
      console.error(err);
      if (isMissingSupabaseTableError(err)) {
        showToast('خطأ: جدول financial_transactions غير موجود في Supabase. افتح إعدادات Supabase لنسخ كود إنشاء الجدول.', 'error', 9000);
        openSupabaseModal();
      } else {
        showToast('حدث خطأ أثناء الحفظ في Supabase: ' + (err.message || 'تحقق من أسماء الأعمدة في الجدول'), 'error');
      }
    } finally {
      if (btn) {
        btn.innerHTML = origHTML;
        btn.disabled = false;
      }
    }
  }

  // Fetch and Sync records from Supabase (with 1000-row pagination)
  async function syncFromSupabase(silentIfEmpty = false) {
    if (!supabaseClient) {
      await initSupabase();
    }
    if (!supabaseClient) {
      if (!silentIfEmpty) openSupabaseModal();
      return false;
    }

    const btn = document.getElementById('btn-sync-supabase');
    const origHTML = btn ? btn.innerHTML : '';
    if (btn && !silentIfEmpty) {
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
      btn.setAttribute('data-tooltip', 'Syncing from Supabase / جاري الجلب...');
      btn.disabled = true;
    }

    try {
      if (!silentIfEmpty) showToast('جاري جلب ومزامنة العمليات المالية من Supabase...', 'info');
      const allRows = [];
      const pageSize = 1000;
      for (let page = 0; page < 50; page++) {
        const from = page * pageSize;
        const to = from + pageSize - 1;
        const { data, error } = await supabaseClient
          .from('financial_transactions')
          .select('*')
          .order('id', { ascending: true })
          .range(from, to);

        if (error) throw error;
        if (!data || data.length === 0) break;
        allRows.push(...data);
        if (data.length < pageSize) break;
      }

      if (allRows.length === 0) {
        if (!silentIfEmpty) {
          showToast('قاعدة بيانات Supabase فارغة حالياً. قم برفع الشيتات اليومية ثم اضغط على حفظ في Supabase.', 'info', 7000);
        }
        return false;
      }

      // Map back to dashboard structure
      const formatted = allRows.map(d => ({
        'رقم السند': d.voucher_no || '',
        'اسم الفرع': d.branch_name || '',
        'تسلسل الفرع': d.branch_seq || '',
        'التاريخ والوقت': d.txn_date || '',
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

      await mergeAndStoreDailyTransactions(formatted, 'قاعدة بيانات Supabase');
      window.__currentDatasetVersion = Date.now();
      window.__tabRenderCache = {};
      if (!silentIfEmpty) {
        showToast(`تمت المزامنة بنجاح! تم استرجاع ودمج ${allRows.length.toLocaleString('en-US')} حركة مسجلة من Supabase في الأرشيف التراكمي.`, 'success', 8000);
      }
      return true;
    } catch (err) {
      console.error(err);
      if (!silentIfEmpty) {
        if (isMissingSupabaseTableError(err)) {
          showToast('جدول (financial_transactions) غير موجود في Supabase بعد. افتح إعدادات Supabase لنسخ كود إنشاء الجدول.', 'error', 9000);
          openSupabaseModal();
        } else {
          showToast('خطأ أثناء جلب البيانات: ' + (err.message || ''), 'error', 7000);
        }
      }
      return false;
    } finally {
      if (btn && !silentIfEmpty) {
        btn.innerHTML = origHTML;
        btn.disabled = false;
      }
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
    try {
      const master = (typeof getActiveMasterData === 'function') ? getActiveMasterData() : (window.masterOriginalData || []);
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
      if (typeof showToast === 'function') showToast(`تم تصدير النسخة الاحتياطية (${master.length} حركة + ${fleet.length} سيارة)`, 'success');
    } catch (err) {
      if (typeof showToast === 'function') showToast('تعذر تصدير النسخة الاحتياطية: ' + err.message, 'error');
    }
  }
  window.exportFullPlatformBackup = exportFullPlatformBackup;

  function importFullPlatformBackup(event) {
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
      try {
        const data = JSON.parse(e.target.result);
        if (!data || data.app !== 'financial-analytics-app') {
          if (typeof showToast === 'function') showToast('ملف النسخة الاحتياطية غير صالح.', 'error');
          return;
        }
        if (Array.isArray(data.fleet)) {
          window.companyFleet = data.fleet;
          if (data.fleetExpiryHas) {
            window.__fleetExpiryHas = data.fleetExpiryHas;
            try { localStorage.setItem('fa_fleet_expiry_has', JSON.stringify(data.fleetExpiryHas)); } catch (er) {}
          }
          if (typeof saveFleetToIndexedDB === 'function') await saveFleetToIndexedDB(data.fleet);
          if (typeof updateFleetBadges === 'function') updateFleetBadges();
          if (typeof syncFleetExpiryNotifications === 'function') syncFleetExpiryNotifications();
        }
        if (Array.isArray(data.transactions) && data.transactions.length > 0) {
          window.masterOriginalData = data.transactions;
          window.globalData = data.transactions;
          window.currentFilteredData = data.transactions;
          if (typeof saveCumulativeTransactions === 'function') await saveCumulativeTransactions(data.transactions);
          if (typeof populateGlobalFilterOptions === 'function') populateGlobalFilterOptions(true);
          if (typeof applyGlobalFilters === 'function') applyGlobalFilters();
        }
        if (typeof showToast === 'function') showToast(`تمت استعادة النسخة الاحتياطية بنجاح (${(data.transactions || []).length} حركة و ${(data.fleet || []).length} سيارة)`, 'success');
      } catch (err) {
        if (typeof showToast === 'function') showToast('خطأ في قراءة النسخة الاحتياطية: ' + err.message, 'error');
      } finally {
        event.target.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }
  window.importFullPlatformBackup = importFullPlatformBackup;
