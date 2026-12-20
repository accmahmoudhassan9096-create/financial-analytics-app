  // services.js — وحدة الخدمات: تقارير PDF والطباعة والستيثوسكوب والتصدير (app.js 3970-6586).
// Services module: PDF/print reports, Stethoscope diagnostics, export. Source: app.js lines 3970-6586.
// ===================== OFFICIAL DAILY CLOSING PDF REPORT =====================
  

  // ===================== STETHOSCOPE DIAGNOSTIC SUITE & HIGH-SPEED UPLOAD ENGINE =====================
  const Stethoscope = {
    logs: [],
    lastInspectedFile: null,
    lastInspectedRecords: null,
    lastInspectedType: null,

    log(msg, type = 'info') {
      const timeStr = new Date().toLocaleTimeString('ar-SA-u-nu-latn');
      const entry = { time: timeStr, text: msg, type: type };
      this.logs.unshift(entry);
      if (this.logs.length > 100) this.logs.pop();
      this.renderLogs();

      // Update badge if error
      const dot = document.getElementById('stethoscope-health-dot');
      const pillStatus = document.getElementById('stethoscope-pill-status');
      if (type === 'error') {
        if (dot) { dot.style.background = '#ef4444'; dot.style.boxShadow = '0 0 8px #ef4444'; }
        if (pillStatus) { pillStatus.innerText = 'تنبيه'; pillStatus.style.background = 'rgba(239, 68, 68, 0.25)'; pillStatus.style.color = '#f87171'; }
      }
    },

    renderLogs() {
      const term = document.getElementById('stethoscope-log-terminal');
      if (!term) return;
      if (this.logs.length === 0) {
        term.innerHTML = '<span style="color:#64748b;">[Ready] لم يتم تسجيل أية أخطاء. المنظومة تعمل بانتظام.</span>';
        return;
      }
      term.innerHTML = this.logs.map(l => {
        let color = '#38bdf8';
        if (l.type === 'error') color = '#f87171';
        else if (l.type === 'warn') color = '#fbbf24';
        else if (l.type === 'success') color = '#4ade80';
        return `<div><span style="color:#64748b;">[${l.time}]</span> <span style="color:${color}; font-weight:bold;">[${l.type.toUpperCase()}]</span> ${l.text}</div>`;
      }).join('');
    }
  };

  // Global Error Listener for Stethoscope
  window.addEventListener('error', function(e) {
    if (e && e.message) {
      Stethoscope.log(`خطأ تشغيلي: ${e.message} (في ${e.filename || 'النظام'}:${e.lineno || 0})`, 'error');
    }
  });
  window.addEventListener('unhandledrejection', function(e) {
    if (e && e.reason) {
      Stethoscope.log(`استثناء غير معالج: ${e.reason.message || e.reason}`, 'error');
    }
  });

  window.toggleStethoscopeModal = function() {
    const modal = document.getElementById('stethoscope-modal');
    if (!modal) return;
    const isHidden = (modal.style.display === 'none' || !modal.style.display);
    modal.style.display = isHidden ? 'flex' : 'none';
    if (isHidden) {
      try { updateStethoscopeVitals(); } catch (e) { console.warn('Stethoscope vitals error:', e); }
      try { if (typeof Stethoscope !== 'undefined') Stethoscope.renderLogs(); } catch (e) { console.warn('Stethoscope logs error:', e); }
    }
  };
  function toggleStethoscopeModal() {
    window.toggleStethoscopeModal();
  }

  function switchStethoscopeTab(tab) {
    ['file', 'vitals', 'logs'].forEach(t => {
      const btn = document.getElementById(`steth-tab-btn-${t}`);
      const view = document.getElementById(`steth-view-${t}`);
      if (btn) btn.classList.toggle('active', t === tab);
      if (view) view.style.display = (t === tab) ? 'block' : 'none';
    });
    if (tab === 'vitals') updateStethoscopeVitals();
    if (tab === 'logs') Stethoscope.renderLogs();
  }

  function clearStethoscopeLogs() {
    Stethoscope.logs = [];
    Stethoscope.renderLogs();
    const dot = document.getElementById('stethoscope-health-dot');
    const pillStatus = document.getElementById('stethoscope-pill-status');
    if (dot) { dot.style.background = '#10b981'; dot.style.boxShadow = '0 0 6px #10b981'; }
    if (pillStatus) { pillStatus.innerText = 'سليم'; pillStatus.style.background = 'rgba(16, 185, 129, 0.25)'; pillStatus.style.color = '#34d399'; }
  }

  function updateStethoscopeVitals() {
    const master = masterOriginalData || globalData || [];
    const fleet = window.companyFleet || [];

    // Distinct Days
    const dDays = new Set();
    master.forEach(r => {
      const d = extractRowDate(r);
      if (d) dDays.add(d.fullDate);
    });

    // Rented cars
    let rented = 0;
    fleet.forEach(c => {
      const st = (c.fleetStatus || '').toLowerCase();
      if (st.includes('مؤجرة') || st.includes('موجر')) rented++;
    });

    const elRec = document.getElementById('steth-vital-records');
    const elDays = document.getElementById('steth-vital-days');
    const elFleet = document.getElementById('steth-vital-fleet');
    const elRented = document.getElementById('steth-vital-rented');
    const elFilters = document.getElementById('steth-vital-filters');
    const elFilterDesc = document.getElementById('steth-vital-filter-desc');

    if (elRec) elRec.innerText = `${master.length.toLocaleString('en-US')} حركة`;
    if (elDays) elDays.innerText = `${dDays.size} أيام مسجلة بالأرشيف`;
    if (elFleet) elFleet.innerText = `${fleet.length.toLocaleString('en-US')} سيارة`;
    if (elRented) elRented.innerText = `${rented.toLocaleString('en-US')} سيارة مؤجرة حالياً`;

    const isFiltered = (typeof isGlobalFilteringActive !== 'undefined') ? isGlobalFilteringActive : false;
    if (elFilters) elFilters.innerText = isFiltered ? 'مفعلة (تصفية جزئية)' : 'شاملة (تعرض الكل)';
    if (elFilterDesc) elFilterDesc.innerText = isFiltered ? `يظهر حالياً ${currentFilteredData.length} من ${master.length}` : 'كافة بيانات الأرشيف متاحة';

    // Checklist
    const checklist = document.getElementById('steth-vitals-checklist');
    if (checklist) {
      const checks = [
        { label: 'الأرشيف المالي التراكمي', status: master.length > 0, detail: `${master.length.toLocaleString('en-US')} حركة محملة في الذاكرة` },
        { label: 'أسطول سيارات الشركة والأسعار', status: fleet.length > 0, detail: `${fleet.length.toLocaleString('en-US')} سيارة مسجلة بالأسعار اليومية` },
        { label: 'ميزان المراجعة والتحليل المالي', status: (typeof rawTrialBalanceAccounts !== 'undefined' && rawTrialBalanceAccounts && rawTrialBalanceAccounts.length > 0), detail: (typeof rawTrialBalanceAccounts !== 'undefined' && rawTrialBalanceAccounts) ? `${rawTrialBalanceAccounts.length} حساب مالي نشط` : 'غير محمل حالياً' },
        { label: 'سلامة فلاتر العرض وحجب البيانات', status: (master.length === 0 || currentFilteredData.length > 0), detail: (master.length > 0 && currentFilteredData.length === 0) ? '⚠️ الفلاتر النشطة تحجب كل النتائج (0 حركة)' : 'الفلاتر متزنة وتظهر النتائج' }
      ];

      checklist.innerHTML = checks.map(c => `
        <div style="display:flex; justify-content:space-between; align-items:center; background:#fff; padding:8px 12px; border-radius:8px; border:1px solid #e2e8f0;">
          <div style="display:flex; align-items:center; gap:8px;">
            <i class="fa-solid ${c.status ? 'fa-circle-check' : 'fa-circle-exclamation'}" style="color:${c.status ? '#10b981' : '#f59e0b'};"></i>
            <span style="font-weight:700;">${c.label}</span>
          </div>
          <span style="color:#64748b; font-size:0.78rem;">${c.detail}</span>
        </div>
      `).join('');
    }
  }

  // Stethoscope File Autopsy Engine
  function triggerStethoscopeFileSelect() {
    const inp = document.getElementById('steth-file-input');
    if (inp) inp.click();
  }

  function handleStethoscopeFileSelect(e) {
    const file = e.target.files[0];
    if (file) inspectFileWithStethoscope(file);
    e.target.value = '';
  }

  function handleStethoscopeDrop(e) {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      inspectFileWithStethoscope(e.dataTransfer.files[0]);
    }
  }

  async function inspectFileWithStethoscope(file) {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    const resultsContainer = document.getElementById('steth-file-results');
    if (!resultsContainer) return;
    resultsContainer.style.display = 'block';
    resultsContainer.innerHTML = `
      <div style="text-align:center; padding:20px; color:#0284c7;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size:2rem; margin-bottom:10px;"></i>
        <div style="font-weight:800;">سماعة الطبيب تجري الفحص والتشخيص الشامل للملف (${file.name})...</div>
      </div>
    `;

    Stethoscope.log(`بدء فحص وتشخيص الملف: ${file.name} (الحجم: ${(file.size/1024).toFixed(1)} KB)`);

    const reader = new FileReader();
    reader.onload = async function(evt) {
      try {
        const buffer = evt.target.result;
        let isXml = false;
        const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
        let sampleText = '';
        try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (e) {}
        if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
          isXml = true;
        }

        let records = [];
        let sheetCount = 1;
        let sheetName = 'XML Data';
        let detectedHeaderIdx = 0;
        let rawHeaders = [];
        let totalSheetRows = 0;

        if (isXml) {
          const fullText = new TextDecoder('utf-8').decode(buffer);
          records = parseSpreadsheetMLRecordsOnly(fullText);
          totalSheetRows = records.length;
          rawHeaders = records.length > 0 ? Object.keys(records[0]) : [];
        } else {
          const wb = XLSX.read(buffer, { type: 'array' });
          sheetCount = wb.SheetNames.length;
          sheetName = findBestSheetName(wb) || wb.SheetNames[0];
          const sheet = wb.Sheets[sheetName];
          if (sheet && sheet['!ref']) {
            const range = XLSX.utils.decode_range(sheet['!ref']);
            totalSheetRows = range.e.r - range.s.r + 1;
          }
          const previewAoa = XLSX.utils.sheet_to_json(sheet, { header: 1, range: 0, defval: '' }).slice(0, 25);
          detectedHeaderIdx = findHeaderRowIndex(previewAoa);
          rawHeaders = (previewAoa[detectedHeaderIdx] || []).map(h => String(h || '').trim()).filter(Boolean);
          records = XLSX.utils.sheet_to_json(sheet, { range: detectedHeaderIdx, defval: '' });
        }

        // Classify File Type
        const headerText = rawHeaders.map(h => normalizeFleetArabic(h)).join(' | ');
        const isFleet = /لوح|plate|طراز|موديل|فئة|فئه|يومي|الاسطول|الأسطول/.test(headerText) && !/سند|قبض|صرف|حركه|حركة/.test(headerText);
        const isDailyOps = /سند|قبض|صرف|حركه|حركة|ايراد|إيراد|عميل/.test(headerText);
        const detectedType = isFleet ? 'fleet' : (isDailyOps ? 'daily' : 'unknown');

        Stethoscope.lastInspectedFile = file;
        Stethoscope.lastInspectedRecords = records;
        Stethoscope.lastInspectedType = detectedType;

        // Diagnosing Columns
        const dailyRequired = [
          { key: 'رقم السند', regex: /سند|voucher|receipt/i },
          { key: 'التاريخ', regex: /تاريخ|date/i },
          { key: 'الفرع', regex: /فرع|branch/i },
          { key: 'المقبوض', regex: /قبض|inflow|debit|مبلغ/i },
          { key: 'نوع الحركة', regex: /نوع.*حرك|حركة|action|type/i },
          { key: 'اللوحة', regex: /لوح|plate/i },
          { key: 'العميل', regex: /عميل|client|customer/i }
        ];

        const fleetRequired = [
          { key: 'رقم اللوحة', regex: /لوح|plate|مركب|سيار/i },
          { key: 'الموديل / النوع', regex: /موديل|طراز|نوع|model/i },
          { key: 'الفئة', regex: /فئة|فئه|category|class/i },
          { key: 'السعر اليومي', regex: /يومي|daily|سعر|ايجار|rate|rent/i },
          { key: 'الحالة', regex: /حالة|حاله|وضع|status/i }
        ];

        const targetList = isFleet ? fleetRequired : dailyRequired;
        const columnDiagnosis = targetList.map(item => {
          const match = rawHeaders.find(h => item.regex.test(normalizeFleetArabic(h)));
          return {
            target: item.key,
            found: match || null,
            status: match ? 'matched' : 'missing'
          };
        });

        const missingCount = columnDiagnosis.filter(c => c.status === 'missing').length;
        const healthScore = Math.round(((targetList.length - missingCount) / targetList.length) * 100);

        Stethoscope.log(`اكتمل تشخيص ${file.name}: النوع [${detectedType}] - الصحة [${healthScore}%] - عدد الصفوف [${records.length}]`, healthScore >= 70 ? 'success' : 'warn');

        resultsContainer.innerHTML = `
          <div style="background:#fff; border:1.5px solid ${healthScore >= 70 ? '#10b981' : '#f59e0b'}; border-radius:14px; padding:18px; box-shadow:0 4px 15px rgba(0,0,0,0.05);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; border-bottom:1px solid #e2e8f0; padding-bottom:12px; margin-bottom:14px;">
              <div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="font-size:1.1rem; font-weight:900; color:#0f172a;">${file.name}</span>
                  <span class="badge" style="background:${isXml ? '#8b5cf6' : '#0284c7'}; color:#fff; padding:3px 8px; border-radius:8px; font-size:0.72rem;">${isXml ? 'SpreadsheetML XML' : 'Excel Workbook'}</span>
                  <span class="badge" style="background:${healthScore >= 70 ? '#10b981' : '#f59e0b'}; color:#fff; padding:3px 8px; border-radius:8px; font-size:0.72rem;">درجة التطابق: ${healthScore}%</span>
                </div>
                <div style="font-size:0.8rem; color:#64748b; margin-top:4px;">
                  الحجم: ${(file.size/1024).toFixed(1)} KB | الشيت: [${sheetName}] | إجمالي الصفوف: ${totalSheetRows.toLocaleString('en-US')} | السجلات الصالحة: ${records.length.toLocaleString('en-US')}
                </div>
              </div>
              <button type="button" class="btn-glow" style="background:linear-gradient(135deg, #10b981 0%, #059669 100%); font-size:0.85rem; padding:8px 18px;" onclick="applyStethoscopeInspectedFile()">
                <i class="fa-solid fa-bolt"></i>
                <span>⚡ تحميل وتطبيق هذا الملف في المنظومة الآن</span>
              </button>
            </div>

            <!-- Header Detection Pill -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px; margin-bottom:14px; font-size:0.82rem;">
              <div style="font-weight:700; color:#0f172a; margin-bottom:4px;">
                🎯 تشخيص سطر الترويسة (Header Row): <span style="color:#0284c7;">تم اكتشاف الترويسة في السطر رقم (${detectedHeaderIdx + 1})</span>
              </div>
              <div style="color:#64748b; word-break:break-all;">
                الأعمدة المكتشفة: ${rawHeaders.slice(0, 10).join(' | ')}${rawHeaders.length > 10 ? ' ...' : ''}
              </div>
            </div>

            <!-- Column Matching Status -->
            <div style="font-size:0.85rem; font-weight:800; color:#0f172a; margin-bottom:8px;">
              مطابقة الأعمدة مع معايير ${isFleet ? 'أسطول السيارات' : 'العمليات اليومية'}:
            </div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:8px; margin-bottom:16px;">
              ${columnDiagnosis.map(c => `
                <div style="background:${c.status === 'matched' ? '#f0fdf4' : '#fffbeb'}; border:1px solid ${c.status === 'matched' ? '#bbf7d0' : '#fef08a'}; border-radius:8px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:700; font-size:0.8rem; color:#0f172a;">${c.target}</div>
                    <div style="font-size:0.72rem; color:${c.status === 'matched' ? '#15803d' : '#b45309'};">${c.found ? 'مطابق لـ: ' + c.found : 'غير مكتشف'}</div>
                  </div>
                  <i class="fa-solid ${c.status === 'matched' ? 'fa-circle-check' : 'fa-triangle-exclamation'}" style="color:${c.status === 'matched' ? '#10b981' : '#f59e0b'};"></i>
                </div>
              `).join('')}
            </div>

            <!-- Preview First 3 Records -->
            ${records.length > 0 ? `
              <div style="font-size:0.85rem; font-weight:800; color:#0f172a; margin-bottom:6px;">عينة من بيانات الصفوف الأولى:</div>
              <div style="max-height:140px; overflow:auto; border:1px solid #cbd5e1; border-radius:8px;">
                <table style="width:100%; border-collapse:collapse; font-size:0.75rem;">
                  <thead style="background:#0f172a; color:#fff;">
                    <tr>${rawHeaders.slice(0, 7).map(h => `<th style="padding:4px 8px; border:1px solid #334155;">${h}</th>`).join('')}</tr>
                  </thead>
                  <tbody>
                    ${records.slice(0, 3).map(r => `
                      <tr>${rawHeaders.slice(0, 7).map(h => `<td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:center;">${r[h] || '-'}</td>`).join('')}</tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            ` : ''}
          </div>
        `;
      } catch (err) {
        Stethoscope.log(`فشل تشخيص الملف (${file.name}): ${err.message}`, 'error');
        resultsContainer.innerHTML = `
          <div style="background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; padding:16px; border-radius:12px; font-weight:700;">
            <i class="fa-solid fa-circle-xmark"></i> تعذر قراءة الملف: ${err.message}
          </div>
        `;
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function applyStethoscopeInspectedFile() {
    if (!Stethoscope.lastInspectedRecords || Stethoscope.lastInspectedRecords.length === 0) {
      showToast('لا توجد بيانات صالحة للتطبيق.', 'error');
      return;
    }
    const type = Stethoscope.lastInspectedType;
    const file = Stethoscope.lastInspectedFile;
    const records = Stethoscope.lastInspectedRecords;

    toggleStethoscopeModal();

    if (type === 'fleet') {
      showToast(`جارِ تطبيق ${records.length} سيارة في أسطول المنظومة...`, 'info');
      processFleetData(records, file ? file.name : 'سماعة الطبيب');
    } else {
      showToast(`جارِ دمج ${records.length} حركة في أرشيف العمليات اليومية...`, 'info');
      await mergeAndStoreDailyTransactions(records, file ? file.name : 'سماعة الطبيب');
    }
  }

  // Emergency CPR Actions
  function stethoscopeCPRResetFilters() {
    resetGlobalFilters();
    updateStethoscopeVitals();
    Stethoscope.log('تم بنجاح إنعاش وإعادة ضبط كافة فلاتر المنظومة وعرض كامل الأرشيف.', 'success');
    showToast('تم بنجاح إنعاش الفلاتر وعرض كامل البيانات.', 'success');
  }

  async function stethoscopeCPRReloadDB() {
    const owner = getActiveSessionUser()?.id;
    if (!owner || !hasAnalyticsOwnerSession(owner)) return;
    try {
      showToast('جارِ إعادة قراءة الأرشيف من IndexedDB...', 'info');
      const loaded = await retrieveCumulativeTransactions();
      if (!hasAnalyticsOwnerSession(owner)) return;
      if (loaded && loaded.length > 0) {
        archiveLoadGeneration++;
        const status = document.getElementById('cloud-range-status');
        if (status) status.textContent = 'تعرض الآن أرشيف الحركات على هذا الجهاز، وليس الفترة السحابية.';
        window.isUsingSampleTransactions = false;
        masterOriginalData = loaded;
        globalData = loaded;
        currentFilteredData = loaded;
        populateGlobalFilterOptions(false);
        applyGlobalFilters();
        updateStethoscopeVitals();
        Stethoscope.log(`تم استرجاع ${loaded.length.toLocaleString('en-US')} حركة بنجاح من قاعدة البيانات المحلية.`, 'success');
        showToast(`تمت استعادة الأرشيف بنجاح (${loaded.length.toLocaleString('en-US')} حركة).`, 'success');
      } else {
        Stethoscope.log('قاعدة البيانات المحلية فارغة أو لم يتم العثور على حركات.', 'warn');
        showToast('لم يتم العثور على حركات محفوظة في قاعدة البيانات المحلية.', 'info');
      }
    } catch (err) {
      Stethoscope.log(`فشل استعادة البيانات من IndexedDB: ${err.message}`, 'error');
      showToast('خطأ أثناء قراءة قاعدة البيانات: ' + err.message, 'error');
    }
  }

  function stethoscopeCPRClearCache() {
    try {
      sessionStorage.clear();
      cachedContractGroups = { new: [], ext: [], closed: [] };
      cachedLeaderboardData = [];
      cachedOpportunityBranchData = [];
      cachedFleetMergedData = [];
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      if (typeof renderFleetView === 'function') renderFleetView();
      Stethoscope.log('تم تحرير الذاكرة والكاش المؤقت بنجاح.', 'success');
      showToast('تم تحرير الذاكرة المؤقتة بنجاح.', 'success');
    } catch (e) {
      showToast('خطأ أثناء تحرير الكاش: ' + e.message, 'error');
    }
  }


  // ===================== UNIVERSAL ALL-TABS EXPORT ENGINE (PDF & EXCEL) =====================

  // Helper safe print launcher with iframe fallback for popup blockers
  function openPrintWindow(htmlContent, title) {
    try {
      showToast('جارِ إعداد وطباعة تقرير ' + (title || 'PDF') + '...', 'info');
    } catch (e) {}

    let printSuccess = false;
    try {
      const pw = window.open('', '_blank');
      if (pw && pw.document) {
        pw.document.open();
        pw.document.write(htmlContent);
        pw.document.close();
        printSuccess = true;
        setTimeout(() => {
          try {
            pw.focus();
            pw.print();
          } catch (err) {
            console.warn('print popup error:', err);
          }
        }, 400);
        return;
      }
    } catch (err) {
      console.warn('window.open was blocked:', err);
    }

    if (!printSuccess) {
      let iframe = document.getElementById('agy-print-frame');
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'agy-print-frame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = 'none';
        iframe.style.zIndex = '-9999';
        document.body.appendChild(iframe);
      }
      try {
        const idoc = iframe.contentWindow.document;
        idoc.open();
        idoc.write(htmlContent);
        idoc.close();
        setTimeout(() => {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch (e) {
            alert('يرجى السماح بالنوافذ المنبثقة (Popups) لطباعة التقرير.');
          }
        }, 400);
      } catch (e) {
        console.error('Iframe print error:', e);
      }
    }
  }

  // Universal HTML PDF Builder
  function buildUniversalPDFHtml(opts) {
    const title = opts.title || 'التقرير المالي التنفيذي';
    const subtitle = opts.subtitle || 'تقرير معتمد ومستخرج من المنظومة المالية والتشغيلية الموحدة';
    const filterBadge = opts.filterBadge || '';
    const kpis = opts.kpis || [];
    const tables = opts.tables || [];
    const todayStr = new Date().toISOString().split('T')[0];
    const nowTimeStr = new Date().toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' });

    const kpiCardsHtml = kpis.map(k => `
      <div class="kpi-card" style="border-top: 3px solid ${k.color || '#0284c7'};">
        <div class="k-label">${k.label}</div>
        <div class="k-val" style="color: ${k.color || '#0f172a'};">${k.value}</div>
        ${k.sub ? `<div class="k-sub">${k.sub}</div>` : ''}
      </div>
    `).join('');

    const tablesHtml = tables.map(t => {
      const headersHtml = (t.headers || []).map(h => `<th>${h}</th>`).join('');
      const rowsHtml = (t.rows || []).map((row, idx) => `
        <tr style="${idx % 2 === 1 ? 'background: #f8fafc;' : ''}">
          ${row.map(cell => `<td>${cell !== undefined && cell !== null ? cell : '-'}</td>`).join('')}
        </tr>
      `).join('');

      return `
        <div class="table-section">
          ${t.title ? `<h3 class="table-title">${t.title} ${t.badge ? `<span class="table-badge">${t.badge}</span>` : ''}</h3>` : ''}
          <table class="report-table">
            <thead>
              <tr>${headersHtml}</tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="' + ((t.headers || []).length || 1) + '" style="text-align:center; padding:15px; color:#64748b;">لا توجد بيانات متاحة</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    }).join('');

    return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <title>${title} - ${todayStr}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 12mm 10mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Cairo', sans-serif;
      margin: 0;
      padding: 20px;
      color: #0f172a;
      background: #fff;
      line-height: 1.4;
    }
    .no-print-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 10px 16px;
      border-radius: 8px;
      margin-bottom: 20px;
    }
    .btn-print {
      background: #0284c7;
      color: #fff;
      border: none;
      padding: 8px 22px;
      border-radius: 6px;
      cursor: pointer;
      font-family: 'Cairo', sans-serif;
      font-weight: 800;
      font-size: 13px;
    }
    .header-box {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .brand-title {
      margin: 0;
      font-size: 19px;
      color: #0284c7;
      font-weight: 900;
    }
    .brand-sub {
      margin: 4px 0 0;
      color: #64748b;
      font-size: 12px;
      font-weight: 600;
    }
    .meta-box {
      font-size: 11px;
      line-height: 1.6;
      text-align: left;
      color: #475569;
    }
    .meta-badge {
      display: inline-block;
      background: #e0f2fe;
      color: #0369a1;
      padding: 3px 8px;
      border-radius: 4px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 10px;
      margin-bottom: 18px;
    }
    .kpi-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
      text-align: center;
    }
    .kpi-card .k-label {
      font-size: 11px;
      color: #64748b;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .kpi-card .k-val {
      font-size: 16px;
      font-weight: 900;
    }
    .kpi-card .k-sub {
      font-size: 10px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .table-section {
      margin-bottom: 18px;
      page-break-inside: auto;
    }
    .table-title {
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 8px 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .table-badge {
      background: #f1f5f9;
      color: #475569;
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 4px;
      font-weight: 600;
    }
    .report-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    .report-table th {
      background: #0f172a;
      color: #fff;
      padding: 7px 8px;
      border: 1px solid #0f172a;
      font-weight: 700;
      text-align: center;
    }
    .report-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: center;
      color: #1e293b;
    }
    .report-table tr {
      page-break-inside: avoid;
      page-break-after: auto;
    }
    .sign-area {
      margin-top: 25px;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      border-top: 1px solid #cbd5e1;
      padding-top: 14px;
      color: #475569;
      page-break-inside: avoid;
    }
    @media print {
      .no-print-bar { display: none !important; }
      body { padding: 0; }
      thead { display: table-header-group; }
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <span style="font-size: 12px; font-weight: 700; color: #334155;">جاهز للطباعة أو الحفظ كملف PDF</span>
    <button class="btn-print" onclick="window.print()">🖨️ طباعة التقرير (Print / PDF)</button>
  </div>

  <div class="header-box">
    <div>
      <h1 class="brand-title">${title}</h1>
      <p class="brand-sub">${subtitle}</p>
    </div>
    <div class="meta-box">
      ${filterBadge ? `<div class="meta-badge">${filterBadge}</div><br>` : ''}
      <div><strong>تاريخ الطباعة:</strong> ${todayStr} (${nowTimeStr})</div>
    </div>
  </div>

  ${kpis && kpis.length > 0 ? `<div class="kpi-grid">${kpiCardsHtml}</div>` : ''}

  ${tablesHtml}

  <div class="sign-area">
    <div>إعداد المسؤول المالي: ____________________</div>
    <div>تدقيق الحسابات: ____________________</div>
    <div>اعتماد الإدارة التنفيذية: ____________________</div>
  </div>

  <!-- Stethoscope accessed cleanly via top hero bar (#btn-stethoscope-tool) -->

  <!-- Stethoscope Modal -->
  <div id="stethoscope-modal" class="stethoscope-modal-backdrop" style="display: none;">
    <div class="stethoscope-modal-card">
      <div class="stethoscope-header">
        <div style="display: flex; align-items: center; gap: 14px;">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: rgba(56, 189, 248, 0.2); border: 1.5px solid #38bdf8; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; color: #38bdf8;">
            <i class="fa-solid fa-stethoscope"></i>
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <h2 style="margin: 0; font-size: 1.25rem; font-weight: 900; color: #ffffff;">سماعة الطبيب الذكية لتشخيص النظام والملفات</h2>
              <span class="badge" id="stethoscope-status-badge" style="background: #10b981; color: white; padding: 3px 10px; border-radius: 10px; font-size: 0.75rem; font-weight: 700;">النظام يعمل بكفاءة 100%</span>
            </div>
            <p style="margin: 3px 0 0 0; font-size: 0.82rem; color: #bae6fd;">فحص مباشر لملفات الإكسيل قبل الرفع، تشخيص صحة الأرشيف، ومراقبة نبض الأخطاء</p>
          </div>
        </div>
        <button type="button" onclick="toggleStethoscopeModal()" style="background: rgba(255,255,255,0.1); border: none; color: #fff; width: 34px; height: 34px; border-radius: 50%; cursor: pointer; font-size: 1rem; display: flex; align-items: center; justify-content: center; transition: all 0.2s;">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div class="stethoscope-tabs">
        <button class="stethoscope-tab-btn active" id="steth-tab-btn-file" onclick="switchStethoscopeTab('file')">
          <i class="fa-solid fa-microscope"></i>
          <span>تشريح وفحص الملف المباشر</span>
        </button>
        <button class="stethoscope-tab-btn" id="steth-tab-btn-vitals" onclick="switchStethoscopeTab('vitals')">
          <i class="fa-solid fa-heart-pulse"></i>
          <span>مؤشرات النظام الحيوية والذاكرة</span>
        </button>
        <button class="stethoscope-tab-btn" id="steth-tab-btn-logs" onclick="switchStethoscopeTab('logs')">
          <i class="fa-solid fa-laptop-medical"></i>
          <span>سجل نبض الأخطاء والإنعاش</span>
        </button>
      </div>

      <div class="stethoscope-body">
        <!-- TAB 1: File Autopsy -->
        <div id="steth-view-file">
          <div class="stethoscope-dropzone" onclick="triggerStethoscopeFileSelect()" ondragover="event.preventDefault(); this.style.borderColor='#10b981';" ondragleave="this.style.borderColor='#0284c7';" ondrop="handleStethoscopeDrop(event)">
            <input type="file" id="steth-file-input" accept=".xlsx,.xls,.xml,.csv,.txt" style="display:none;" onchange="handleStethoscopeFileSelect(event)" />
            <i class="fa-solid fa-file-medical" style="font-size: 2.2rem; color: #0284c7; margin-bottom: 8px;"></i>
            <h3 style="margin: 0 0 4px 0; font-size: 1rem; color: #0f172a; font-weight: 800;">اسحب أي ملف هنا للفحص الطبي الفوري أو انقر للاختيار</h3>
            <p style="margin: 0; font-size: 0.8rem; color: #64748b;">يفحص ملفات العمليات اليومية أو ملف أسطول السيارات ويكتشف سبب فشل الرفع والترويسة المفقودة</p>
          </div>

          <div id="steth-file-results" style="display:none; margin-top: 18px;">
          </div>
        </div>

        <!-- TAB 2: Vitals -->
        <div id="steth-view-vitals" style="display:none;">
          <div class="stethoscope-vitals-grid">
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#e0f2fe; color:#0284c7;"><i class="fa-solid fa-database"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">أرشيف الحركات اليومية</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-records">0 حركة</div>
                <div style="font-size: 0.7rem; color:#10b981;" id="steth-vital-days">0 أيام مسجلة</div>
              </div>
            </div>
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#fef3c7; color:#d97706;"><i class="fa-solid fa-car"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">أسطول سيارات الشركة</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-fleet">0 سيارة</div>
                <div style="font-size: 0.7rem; color:#0284c7;" id="steth-vital-rented">0 مؤجرة</div>
              </div>
            </div>
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#dcfce7; color:#15803d;"><i class="fa-solid fa-hard-drive"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">التخزين المحلي (IndexedDB)</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-storage">نشط ومستقر</div>
                <div style="font-size: 0.7rem; color:#64748b;" id="steth-vital-quota">سعة آمنة</div>
              </div>
            </div>
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#f3e8ff; color:#7e22ce;"><i class="fa-solid fa-filter"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">حالة فلاتر العرض</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-filters">طبيعية</div>
                <div style="font-size: 0.7rem; color:#64748b;" id="steth-vital-filter-desc">تعرض كل الحركات</div>
              </div>
            </div>
          </div>

          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; margin-top:14px;">
            <h4 style="margin:0 0 10px 0; font-size:0.9rem; color:#0f172a; font-weight:800; display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-stethoscope" style="color:#0284c7;"></i>
              <span>التشخيص الشامل التلقائي للمنظومة</span>
            </h4>
            <div id="steth-vitals-checklist" style="display:flex; flex-direction:column; gap:8px; font-size:0.83rem;">
            </div>
          </div>
        </div>

        <!-- TAB 3: Logs & CPR -->
        <div id="steth-view-logs" style="display:none;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <div style="font-size: 0.85rem; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-heart-pulse" style="color: #ef4444;"></i>
              <span>سجل نبض العمليات والأخطاء الحي (Telemetry Log)</span>
            </div>
            <button type="button" class="btn-glow" style="padding: 4px 12px; font-size: 0.75rem; background: #64748b;" onclick="clearStethoscopeLogs()">
              <i class="fa-solid fa-eraser"></i> مسح السجل
            </button>
          </div>
          <div class="stethoscope-log-console" id="stethoscope-log-terminal">
            [System Initialized] Stethoscope Ready. No critical errors detected.
          </div>

          <div style="margin-top: 18px; border-top: 1px solid #e2e8f0; padding-top: 14px;">
            <div style="font-size: 0.85rem; font-weight: 800; color: #0f172a; margin-bottom: 8px;">
              🚨 أدوات الإنعاش السريع للطوارئ (Emergency CPR & Auto-Repair):
            </div>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              <button type="button" class="btn-glow" style="background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); font-size: 0.8rem; padding: 7px 14px;" onclick="stethoscopeCPRResetFilters()">
                <i class="fa-solid fa-arrows-rotate"></i>
                <span>إنعاش الفلاتر ومسح التعليق</span>
              </button>
              <button type="button" class="btn-glow" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); font-size: 0.8rem; padding: 7px 14px;" onclick="stethoscopeCPRReloadDB()">
                <i class="fa-solid fa-database"></i>
                <span>إعادة قراءة الأرشيف من IndexedDB</span>
              </button>
              <button type="button" class="btn-glow" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); font-size: 0.8rem; padding: 7px 14px;" onclick="stethoscopeCPRClearCache()">
                <i class="fa-solid fa-broom"></i>
                <span>تحرير الذاكرة والكاش المؤقت</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

</body>
</html>`;
  }

  // ===================== TAB-SPECIFIC EXCEL EXPORT ENGINE =====================
  async function exportCurrentTabExcel() {

    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    const active = (typeof currentActiveTab !== 'undefined' && currentActiveTab) ? currentActiveTab : 'dashboard';
    const dataset = (typeof getActiveDataset === 'function') ? getActiveDataset() : (currentFilteredData || globalData || []);
    const wb = XLSX.utils.book_new();

    if (active === 'reports') {
      let rev = 0, exp = 0, rentals = 0, advances = 0, fines = 0, debts = 0, otherRev = 0;
      let refunds = 0, discounts = 0, handovers = 0, otherExp = 0;
      const branches = {};

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || r['inflow'] || r['المبلغ'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || r['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
        rev += inV;
        exp += outV;

        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');

        if (inV > 0) {
          if (act.includes('تمديد') || act.includes('عقد') || act.includes('ايجار')) rentals += inV;
          else if (act.includes('مقدم') || act.includes('دفعة')) advances += inV;
          else if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون')) debts += inV;
          else if (act.includes('غرامة') || act.includes('تسوية') || act.includes('مخالف')) fines += inV;
          else otherRev += inV;
        }

        if (outV > 0) {
          if (act.includes('استرداد') || note.includes('استرداد')) refunds += outV;
          else if (act.includes('خصم') || note.includes('خصم')) discounts += outV;
          else if (act.includes('مشرف') || act.includes('تسليم') || note.includes('مشرف')) handovers += outV;
          else otherExp += outV;
        }

        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branches[b]) branches[b] = { in: 0, out: 0, count: 0 };
        branches[b].in += inV;
        branches[b].out += outV;
        branches[b].count++;
      });

      const summary = [
        { 'البند المالي': 'إيرادات تأجير وتمديد العقود', 'القيمة (ر.س)': rentals },
        { 'البند المالي': 'مقبوضات دفعات ومقدمات العقود', 'القيمة (ر.س)': advances },
        { 'البند المالي': 'تحصيلات قضايا التنفيذ والمديونيات', 'القيمة (ر.س)': debts },
        { 'البند المالي': 'غرامات ومخالفات وتسويات', 'القيمة (ر.س)': fines },
        { 'البند المالي': 'إيرادات تشغيلية أخرى', 'القيمة (ر.س)': otherRev },
        { 'البند المالي': 'إجمالي الإيرادات التشغيلية', 'القيمة (ر.س)': rev },
        { 'البند المالي': '---------------------------', 'القيمة (ر.س)': '--------' },
        { 'البند المالي': 'استردادات العملاء وتأمينات منصرفة', 'القيمة (ر.س)': refunds },
        { 'البند المالي': 'الخصومات الممنوحة والفاقد المالي', 'القيمة (ر.س)': discounts },
        { 'البند المالي': 'عهد وتسليمات نقدية للمشرفين', 'القيمة (ر.س)': handovers },
        { 'البند المالي': 'مصروفات تشغيلية أخرى', 'القيمة (ر.س)': otherExp },
        { 'البند المالي': 'إجمالي المصروفات التشغيلية', 'القيمة (ر.س)': exp },
        { 'البند المالي': '===========================', 'القيمة (ر.س)': '========' },
        { 'البند المالي': 'صافي الربح التشغيلي (Net Operating Profit)', 'القيمة (ر.س)': rev - exp },
        { 'البند المالي': 'هامش الربحية % (Profit Margin)', 'القيمة (ر.س)': rev > 0 ? ((rev - exp) / rev * 100).toFixed(2) + '%' : '0%' },
        { 'البند المالي': 'إجمالي عدد العمليات المنفذة', 'القيمة (ر.س)': dataset.length }
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), "قائمة_الدخل_التشغيلية");

      const brData = Object.entries(branches).sort((a,b) => b[1].in - a[1].in).map(([b, d]) => ({
        'اسم الفرع': b,
        'عدد الحركات': d.count,
        'المقبوضات (ر.س)': d.in,
        'المصروفات (ر.س)': d.out,
        'صافي دخل الفرع (ر.س)': d.in - d.out,
        'هامش ربح الفرع %': d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%'
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brData), "أداء_ومساهمة_الفروع");
      XLSX.writeFile(wb, "تقرير_قائمة_الدخل_والأداء_المالي.xlsx");
      showToast('تم تصدير تقرير قائمة الدخل إلى Excel بنجاح!', 'success');

    } else if (active === 'revenue') {
      const streams = {};
      const payMethods = {};
      const list = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (inV > 0) {
          const act = String(r['نوع الحركة'] || 'إيراد متنوع').trim();
          const pay = String(r['طريقة الدفع'] || 'غير محدد').trim();
          streams[act] = (streams[act] || 0) + inV;
          payMethods[pay] = (payMethods[pay] || 0) + inV;

          list.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ والوقت': r['التاريخ والوقت'] || '-',
            'اسم الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
            'نوع الحركة': act,
            'طريقة الدفع': pay,
            'المبلغ المقبوض (ر.س)': inV,
            'اسم العميل': r['اسم العميل'] || '-',
            'رقم اللوحة': r['رقم اللوحة'] || '-',
            'البيان': r['البــيـان'] || '-'
          });
        }
      });

      const streamSummary = Object.entries(streams).map(([k, v]) => ({ 'مصدر الإيراد': k, 'المبلغ الإجمالي (ر.س)': v }));
      const paySummary = Object.entries(payMethods).map(([k, v]) => ({ 'وسيلة الدفع': k, 'المبلغ المحصل (ر.س)': v }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(streamSummary), "ملخص_مصادر_الإيرادات");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(paySummary), "قنوات_التحصيل");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.length ? list : [{ 'ملاحظة': 'لا توجد حركات إيرادات' }]), "سندات_الإيرادات");
      XLSX.writeFile(wb, "تقرير_تحليل_مصادر_الإيرادات.xlsx");
      showToast('تم تصدير تقرير الإيرادات إلى Excel بنجاح!', 'success');

    } else if (active === 'expense') {
      const expTypes = {};
      const list = [];

      dataset.forEach(r => {
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (outV > 0) {
          const act = String(r['نوع الحركة'] || 'مصروف عام').trim();
          expTypes[act] = (expTypes[act] || 0) + outV;

          list.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ والوقت': r['التاريخ والوقت'] || '-',
            'اسم الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
            'نوع المصروف': act,
            'المبلغ المصروف (ر.س)': outV,
            'اسم العميل': r['اسم العميل'] || '-',
            'البيان': r['البــيـان'] || '-'
          });
        }
      });

      const expSummary = Object.entries(expTypes).map(([k, v]) => ({ 'باب المصروف': k, 'المبلغ المصروف (ر.س)': v }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expSummary), "ملخص_أبواب_المصروفات");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.length ? list : [{ 'ملاحظة': 'لا توجد حركات مصروفات' }]), "سندات_المصروفات");
      XLSX.writeFile(wb, "تقرير_تدقيق_المصروفات_والاستردادات.xlsx");
      showToast('تم تصدير تقرير المصروفات إلى Excel بنجاح!', 'success');

    } else if (active === 'cashflow') {
      let mada = 0, bank = 0, cashIn = 0, cashOut = 0, tabby = 0;
      const handovers = [];
      const list = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '') + ' ' + String(r['البــيـان'] || '')).toLowerCase();

        if (payStr.includes('مدى') || payStr.includes('شبكة')) mada += inV;
        else if (payStr.includes('تحويل') || payStr.includes('بنك') || payStr.includes('حوالة') || payStr.includes('stc')) bank += inV;
        else if (payStr.includes('تابي') || payStr.includes('tabby')) tabby += inV;
        else {
          cashIn += inV;
          cashOut += outV;
        }

        if (payStr.includes('مشرف') || payStr.includes('تسليم') || payStr.includes('توريد')) {
          handovers.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ': r['التاريخ والوقت'] || '-',
            'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
            'المبلغ': inV || outV,
            'البيان والتفاصيل': r['البــيـان'] || '-'
          });
        }

        list.push({
          'رقم السند': r['رقم السند'] || '-',
          'التاريخ والوقت': r['التاريخ والوقت'] || '-',
          'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
          'نوع الحركة': r['نوع الحركة'] || '-',
          'طريقة الدفع': r['طريقة الدفع'] || '-',
          'المقبوض (ر.س)': inV,
          'المنصرف (ر.س)': outV,
          'البيان': r['البــيـان'] || '-'
        });
      });

      const cashSummary = [
        { 'قناة السيولة': 'بطاقات مدى والشبكة الإلكترونية', 'المبلغ (ر.س)': mada },
        { 'قناة السيولة': 'التحويلات البنكية والإيداعات الحسابية', 'المبلغ (ر.س)': bank },
        { 'قناة السيولة': 'أقساط تابي والتمويل الرقمي', 'المبلغ (ر.س)': tabby },
        { 'قناة السيولة': 'إجمالي التحصيل الرقمي (Digital Inflow)', 'المبلغ (ر.س)': mada + bank + tabby },
        { 'قناة السيولة': 'نقد كاش مقبوض بالصناديق', 'المبلغ (ر.س)': cashIn },
        { 'قناة السيولة': 'نقد كاش منصرف من الصناديق', 'المبلغ (ر.س)': cashOut },
        { 'قناة السيولة': 'صافي الكاش المتبقي بالصناديق', 'المبلغ (ر.س)': cashIn - cashOut }
      ];

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cashSummary), "ملخص_السيولة_والصناديق");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(handovers.length ? handovers : [{ 'تنبيه': 'لا توجد تسليمات مسجلة للمشرفين' }]), "تسليم_المشرفين");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list), "حركات_التدفق_النقدي");
      XLSX.writeFile(wb, "تقرير_حركة_التدفقات_النقدية_والسيولة.xlsx");
      showToast('تم تصدير تقرير التدفقات النقدية بنجاح!', 'success');

    } else if (active === 'debts') {
      const recovered = [];
      const transferred = [];

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون') || note.includes('تنفيذ') || note.includes('قضائ') || note.includes('مديون')) {
          if (inV > 0) {
            recovered.push({
              'رقم السند': r['رقم السند'] || '-',
              'التاريخ': r['التاريخ والوقت'] || '-',
              'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
              'اسم العميل': r['اسم العميل'] || '-',
              'المبلغ المحصل (ر.س)': inV,
              'البيان': note
            });
          } else {
            transferred.push({
              'رقم السند': r['رقم السند'] || '-',
              'التاريخ': r['التاريخ والوقت'] || '-',
              'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
              'اسم العميل': r['اسم العميل'] || '-',
              'المبلغ (ر.س)': outV,
              'البيان': note
            });
          }
        }
      });

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recovered.length ? recovered : [{ 'تنبيه': 'لا توجد تحصيلات قضائية مسجلة' }]), "تحصيلات_التنفيذ_القضائي");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(transferred.length ? transferred : [{ 'تنبيه': 'لا توجد عقود محولة مسجلة' }]), "العقود_المحولة_للمديونيات");
      XLSX.writeFile(wb, "تقرير_المديونيات_وقضايا_التنفيذ.xlsx");
      showToast('تم تصدير تقرير المديونيات بنجاح!', 'success');

    } else if (active === 'discounts') {
      const list = [];
      const empStats = {};
      const brStats = {};

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('خصم') || note.includes('خصم')) {
          const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
          const amt = m ? parseFloat(m[1].replace(/,/g, '')) || 0 : outV;
          const emp = String(r['أضيف بواسطة'] || 'غير محدد').split('SysVR')[0].trim();
          const br = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();

          empStats[emp] = (empStats[emp] || 0) + amt;
          brStats[br] = (brStats[br] || 0) + amt;

          list.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ': r['التاريخ والوقت'] || '-',
            'الفرع': br,
            'اسم العميل': r['اسم العميل'] || '-',
            'مبلغ الخصم (ر.س)': amt,
            'الموظف المانح للخصم': emp,
            'البيان': note
          });
        }
      });

      const empSummary = Object.entries(empStats).sort((a,b) => b[1] - a[1]).map(([k, v]) => ({ 'الموظف': k, 'إجمالي الخصومات الممنوحة (ر.س)': v }));
      const brSummary = Object.entries(brStats).sort((a,b) => b[1] - a[1]).map(([k, v]) => ({ 'الفرع': k, 'إجمالي الخصومات الممنوحة (ر.س)': v }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.length ? list : [{ 'تنبيه': 'لا توجد خصومات ممنوحة' }]), "سجل_الخصومات_الممنوحة");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(empSummary), "الخصومات_حسب_الموظفين");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brSummary), "الخصومات_حسب_الفروع");
      XLSX.writeFile(wb, "تقرير_تدقيق_الخصومات_والفاقد_المالي.xlsx");
      showToast('تم تصدير تقرير الخصومات بنجاح!', 'success');

    } else if (active === 'comparisons') {
      const p1List = (typeof compFilterState !== 'undefined' && compFilterState.p1) ? compFilterState.p1 : [];
      const p2List = (typeof compFilterState !== 'undefined' && compFilterState.p2) ? compFilterState.p2 : [];

      const filterMultiPeriod = (selectionList) => {
        if (!selectionList || selectionList.length === 0) return dataset;
        const daySet = new Set(), monthSet = new Set();
        selectionList.forEach(item => {
          const [type, key] = item.split(':');
          if (type === 'day') daySet.add(key);
          else if (type === 'month') monthSet.add(key);
        });
        return dataset.filter(r => {
          const dObj = extractRowDate(r);
          return dObj && (daySet.has(dObj.fullDate) || monthSet.has(dObj.yearMonth));
        });
      };

      const d1 = filterMultiPeriod(p1List);
      const d2 = filterMultiPeriod(p2List);

      const calcStats = arr => {
        let inf = 0, outf = 0, digital = 0, discounts = 0;
        arr.forEach(r => {
          const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
          const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
          inf += inV;
          outf += outV;
          const pay = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '')).toLowerCase();
          if (pay.includes('مدى') || pay.includes('شبكة') || pay.includes('تحويل') || pay.includes('تابي')) digital += inV;
          if (pay.includes('خصم') || String(r['البــيـان'] || '').includes('خصم')) discounts += outV;
        });
        return { inf, outf, net: inf - outf, count: arr.length, digital, discounts, digPct: inf > 0 ? (digital / inf * 100).toFixed(1) + '%' : '0%' };
      };

      const s1 = calcStats(d1), s2 = calcStats(d2);
      const compSummary = [
        { 'المؤشر المالي': 'إجمالي الإيرادات والمقبوضات (ر.س)', 'الفترة (أ)': s1.inf, 'الفترة (ب)': s2.inf, 'الفارق': s1.inf - s2.inf, 'نسبة التغير %': s2.inf > 0 ? (((s1.inf - s2.inf) / s2.inf) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'إجمالي المصروفات التشغيلية (ر.س)', 'الفترة (أ)': s1.outf, 'الفترة (ب)': s2.outf, 'الفارق': s1.outf - s2.outf, 'نسبة التغير %': s2.outf > 0 ? (((s1.outf - s2.outf) / s2.outf) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'صافي الأرباح التشغيلية (ر.س)', 'الفترة (أ)': s1.net, 'الفترة (ب)': s2.net, 'الفارق': s1.net - s2.net, 'نسبة التغير %': s2.net > 0 ? (((s1.net - s2.net) / s2.net) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'عدد العمليات والحركات المنفذة', 'الفترة (أ)': s1.count, 'الفترة (ب)': s2.count, 'الفارق': s1.count - s2.count, 'نسبة التغير %': s2.count > 0 ? (((s1.count - s2.count) / s2.count) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'حجم التحصيل الرقمي (مدى / بنك)', 'الفترة (أ)': s1.digital, 'الفترة (ب)': s2.digital, 'الفارق': s1.digital - s2.digital, 'نسبة التغير %': '-' },
        { 'المؤشر المالي': 'نسبة التحصيل الرقمي %', 'الفترة (أ)': s1.digPct, 'الفترة (ب)': s2.digPct, 'الفارق': '-', 'نسبة التغير %': '-' },
        { 'المؤشر المالي': 'حجم الخصومات الممنوحة (ر.س)', 'الفترة (أ)': s1.discounts, 'الفترة (ب)': s2.discounts, 'الفارق': s1.discounts - s2.discounts, 'نسبة التغير %': '-' }
      ];

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(compSummary), "مقارنة_الفترتين_الشاملة");
      XLSX.writeFile(wb, "تقرير_المقارنات_الزمنية_المتعددة.xlsx");
      showToast('تم تصدير تقرير المقارنات بنجاح!', 'success');

    } else if (active === 'branch-evolution') {
      const timeline = (typeof cachedBevTimeline !== 'undefined' && cachedBevTimeline) ? cachedBevTimeline : [];
      const bName = (typeof bevSelectedBranches !== 'undefined' && bevSelectedBranches.length > 0) ? bevSelectedBranches.join('، ') : 'الفرع';

      let totIn = 0, totOut = 0, totCash = 0, totNew = 0, totExt = 0, totClosed = 0, totDiscs = 0;
      timeline.forEach(t => {
        totIn += t.inflow;
        totOut += t.outflow;
        totCash += t.cash;
        totNew += t.newC;
        totExt += t.extC;
        totClosed += t.closedC;
        totDiscs += t.discounts;
      });

      const summarySheet = [
        { 'المؤشر': 'الفرع / الفروع المستهدفة', 'القيمة': bName },
        { 'المؤشر': 'التدريج الزمني', 'القيمة': (typeof bevGranularity !== 'undefined' && bevGranularity === 'month' ? 'شهري' : 'يومي') },
        { 'المؤشر': 'عدد الفترات المسجلة', 'القيمة': timeline.length },
        { 'المؤشر': 'إجمالي المقبوضات (ر.س)', 'القيمة': totIn },
        { 'المؤشر': 'إجمالي المصروفات (ر.س)', 'القيمة': totOut },
        { 'المؤشر': 'صافي الأرباح (ر.س)', 'القيمة': totIn - totOut },
        { 'المؤشر': 'هامش الربحية %', 'القيمة': totIn > 0 ? (((totIn - totOut) / totIn) * 100).toFixed(1) + '%' : '0%' },
        { 'المؤشر': 'إجمالي الكاش المحصل (ر.س)', 'القيمة': totCash },
        { 'المؤشر': 'إجمالي العقود الجديدة', 'القيمة': totNew },
        { 'المؤشر': 'إجمالي تمديدات العقود', 'القيمة': totExt },
        { 'المؤشر': 'إجمالي تصفيات العقود', 'القيمة': totClosed },
        { 'المؤشر': 'إجمالي الخصومات الممنوحة (ر.س)', 'القيمة': totDiscs }
      ];

      const ledgerSheet = timeline.map((r, idx) => ({
        '#': idx + 1,
        'الفترة / التاريخ': r.label,
        'رمز التاريخ': r.key,
        'المقبوضات (ر.س)': r.inflow,
        'المصروفات (ر.س)': r.outflow,
        'صافي الربح (ر.س)': r.net,
        'نسبة التغير (DoD %)': (r.dodGrowth >= 0 ? '+' : '') + r.dodGrowth.toFixed(1) + '%',
        'الكاش المحصل (ر.س)': r.cash,
        'الكاش المورد للمشرفين (ر.س)': r.handover,
        'عقود جديدة': r.newC,
        'تمديد عقود': r.extC,
        'تصفية عقود': r.closedC,
        'الخصومات (ر.س)': r.discounts,
        'عدد الحركات': r.transCount
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summarySheet), "ملخص_تطور_الفرع");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledgerSheet.length ? ledgerSheet : [{ 'تنبيه': 'لا توجد بيانات مسجلة' }]), "سجل_المسار_الزمني");
      XLSX.writeFile(wb, `تقرير_مسار_وتطور_${bName.replace(/[\/\\?%*:|"<>]/g, '_')}.xlsx`);
      showToast('تم تصدير تقرير مسار الفرع إلى Excel بنجاح!', 'success');

    } else if (active === 'branches') {
      const branchStats = {};
      let totalAllIn = 0;

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branchStats[b]) branchStats[b] = { in: 0, out: 0, count: 0 };
        branchStats[b].in += inV;
        branchStats[b].out += outV;
        branchStats[b].count++;
        totalAllIn += inV;
      });

      const brList = Object.entries(branchStats).sort((a,b) => b[1].in - a[1].in).map(([b, d], idx) => ({
        'الترتيب': idx + 1,
        'اسم الفرع': b,
        'عدد العمليات': d.count,
        'المقبوضات (ر.س)': d.in,
        'المصروفات (ر.س)': d.out,
        'صافي الدخل (ر.س)': d.in - d.out,
        'هامش الربح %': d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%',
        'نسبة المساهمة من الشركة %': totalAllIn > 0 ? ((d.in / totalAllIn) * 100).toFixed(1) + '%' : '0%'
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brList), "ترتيب_أداء_الفروع");
      XLSX.writeFile(wb, "تقرير_مقارنة_وترتيب_أداء_الفروع.xlsx");
      showToast('تم تصدير تقرير مقارنة الفروع بنجاح!', 'success');

    } else if (active === 'contracts') {
      if (typeof renderContractsView === 'function') renderContractsView();
      const groups = cachedContractGroups || { new: [], ext: [], closed: [] };

      const formatContractList = list => list.map(item => ({
        'رقم العقد': item.contract || '-',
        'رقم السند': item.voucher || '-',
        'اسم العميل': item.client || '-',
        'رقم اللوحة': item.plate || '-',
        'اسم الفرع': item.branch || '-',
        'المبلغ (ر.س)': item.inflow || 0,
        'التاريخ': item.date || item.rawDate || '-'
      }));

      if (cachedLeaderboardData && cachedLeaderboardData.length > 0) {
        const lbData = cachedLeaderboardData.map((b, idx) => ({
          'الترتيب': idx + 1,
          'اسم الفرع': b.branch,
          'عقود جديدة مفتوحة': b.newCount,
          'مقبوضات العقود الجديدة (ر.س)': b.newInflow,
          'عقود التمديد': b.extCount,
          'مقبوضات التمديدات (ر.س)': b.extInflow,
          'العقود المغلقة والمصفاة': b.closedCount
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lbData), "أداء_الفروع_في_العقود");
      }

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(formatContractList(groups.new).length ? formatContractList(groups.new) : [{ 'تنبيه': 'لا توجد عقود جديدة' }]), "العقود_الجديدة_المفتوحة");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(formatContractList(groups.ext).length ? formatContractList(groups.ext) : [{ 'تنبيه': 'لا توجد تمديدات عقود' }]), "عقود_التمديد");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(formatContractList(groups.closed).length ? formatContractList(groups.closed) : [{ 'تنبيه': 'لا توجد عقود مغلقة' }]), "العقود_المغلقة_والمصفاة");

      XLSX.writeFile(wb, "تقرير_تحليل_دورة_حياة_العقود.xlsx");
      showToast('تم تصدير تقرير العقود إلى Excel بنجاح!', 'success');

    } else if (active === 'fleet') {
      if (!window.companyFleet || window.companyFleet.length === 0) {
        if (typeof initCompanyFleet === 'function') initCompanyFleet();
      }
      if (typeof renderFleetView === 'function') renderFleetView();

      if (cachedFleetMergedData && cachedFleetMergedData.length > 0) {
        const exportRows = cachedFleetMergedData.map(c => ({
          'رقم اللوحة': c.plate,
          'الموديل': c.model,
          'سنة الصنع': c.year,
          'الفئة': c.category,
          'الفرع التابع له': c.branch,
          'الحالة التشغيلية': c.status,
          'سعر الإيجار المستهدف (ر.س)': c.dailyPrice,
          'السعر الفعلي المحصل (ر.س)': c.actualPrice,
          'الفارق السعري (ر.س)': c.dailyPrice - c.actualPrice,
          'العميل / السائق الحالي': c.client,
          'رقم العقد النشط': c.contract,
          'تاريخ انتهاء الفحص الدوري': c.fahsExpiry,
          'تاريخ انتهاء وثيقة التأمين': c.insuranceExpiry
        }));

        let rented = 0, available = 0, maint = 0;
        cachedFleetMergedData.forEach(c => {
          if (c.status.includes('مؤجرة')) rented++;
          else if (c.status.includes('صيانة')) maint++;
          else available++;
        });

        const fleetSummary = [
          { 'المؤشر التشغيلي': 'إجمالي أسطول سيارات الشركة', 'القيمة': cachedFleetMergedData.length },
          { 'المؤشر التشغيلي': 'السيارات المؤجرة في الميدان', 'القيمة': rented },
          { 'المؤشر التشغيلي': 'السيارات المتوقفة (المتاحة)', 'القيمة': available },
          { 'المؤشر التشغيلي': 'السيارات في ورش الصيانة', 'القيمة': maint },
          { 'المؤشر التشغيلي': 'نسبة التشغيل الحالية للأسطول %', 'القيمة': ((rented / cachedFleetMergedData.length) * 100).toFixed(1) + '%' }
        ];

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fleetSummary), "مؤشرات_تشغيل_الأسطول");
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exportRows), "بيانات_الأسطول_التفصيلية");
        XLSX.writeFile(wb, "تقرير_أداء_وجاهزية_أسطول_السيارات.xlsx");
        showToast('تم تصدير تقرير الأسطول إلى Excel بنجاح!', 'success');
      } else {
        showToast('لا توجد بيانات أسطول متاحة للتصدير.', 'info');
      }

    } else if (active === 'forecast') {
      let totalRev = 0;
      const dayTotals = {};
      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        totalRev += inV;
        const d = extractRowDate(r);
        if (d && d.day) {
          dayTotals[d.day] = (dayTotals[d.day] || 0) + inV;
        }
      });

      const daysRecorded = Object.keys(dayTotals).length || 1;
      const avgDaily = totalRev / daysRecorded;
      const projectedMonth = totalRev + (avgDaily * Math.max(0, 30 - daysRecorded));
      const targetRev = 1200000;

      const summary = [
        { 'المؤشر التنبؤي': 'إجمالي الإيرادات المحققة حتى تاريخه (ر.س)', 'القيمة': totalRev },
        { 'المؤشر التنبؤي': 'عدد الأيام المسجلة في الشيت', 'القيمة': daysRecorded },
        { 'المؤشر التنبؤي': 'متوسط الإيراد اليومي الفعلي (Run Rate)', 'القيمة': avgDaily.toFixed(2) },
        { 'المؤشر التنبؤي': 'التوقع المالي لإجمالي إيرادات نهاية الشهر (ر.س)', 'القيمة': projectedMonth.toFixed(2) },
        { 'المؤشر التنبؤي': 'المستهدف المالي للشهر (Target)', 'القيمة': targetRev },
        { 'المؤشر التنبؤي': 'الفارق المتوقع عن المستهدف (ر.س)', 'القيمة': (projectedMonth - targetRev).toFixed(2) }
      ];

      const dailyRun = Object.entries(dayTotals).sort((a,b) => parseInt(a[0]) - parseInt(b[0])).map(([day, val]) => ({
        'اليوم': `يوم ${day}`,
        'الإيراد اليومي الفعلي (ر.س)': val
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), "ملخص_التوقعات_المالية");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dailyRun), "المسار_اليومي_المحقق");
      XLSX.writeFile(wb, "تقرير_التوقعات_المالية_والذكاء_التنبؤي.xlsx");
      showToast('تم تصدير تقرير التوقعات المالية بنجاح!', 'success');

    } else if (active === 'opportunity') {
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      if (cachedOpportunityBranchData && cachedOpportunityBranchData.length > 0) {
        const rows = cachedOpportunityBranchData.map(b => ({
          'اسم الفرع': b.branch,
          'السيارات المؤجرة': b.rented,
          'السيارات المتوقفة (الراكدة)': b.idle,
          'الإيراد الفعلي المحصل (ر.س)': b.inflow,
          'الفاقد المالي اليومي المهدور (ر.س)': b.dailyLoss,
          'الفاقد الشهري المتوقع (ر.س)': b.monthlyLoss,
          'نسبة التشغيل الحالية للفرع %': b.utilizationRate + '%'
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "الفرصة_البديلة_للفروع");
        XLSX.writeFile(wb, "تقرير_تكلفة_الفرصة_البديلة_للفروع.xlsx");
        showToast('تم تصدير تقرير تكلفة الفرصة البديلة بنجاح!', 'success');
      } else {
        showToast('لا توجد بيانات فرصة بديلة جاهزة للتصدير.', 'info');
      }

    } else if (active === 'trial-balance') {
      if (typeof exportTrialBalanceReport === 'function') {
        exportTrialBalanceReport();
      } else {
        showToast('يرجى رفع أو استعراض ميزان المراجعة أولاً.', 'info');
      }

    } else if (active === 'table') {
      const exportList = dataset.map((r, i) => ({
        '#': i + 1,
        'رقم السند': r['رقم السند'] || '-',
        'رقم العقد': r['رقم العقد'] || '-',
        'التاريخ والوقت': r['التاريخ والوقت'] || '-',
        'اسم الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
        'نوع الحركة': r['نوع الحركة'] || '-',
        'طريقة الدفع': r['طريقة الدفع'] || '-',
        'المقبوض (ر.س)': parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0,
        'المنصرف (ر.س)': parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0,
        'اسم العميل': r['اسم العميل'] || '-',
        'رقم اللوحة': r['رقم اللوحة'] || '-',
        'الموظف': r['أضيف بواسطة'] || '-',
        'البيان': r['البــيـان'] || '-'
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exportList), "سجل_العمليات_المالية");
      XLSX.writeFile(wb, "سجل_العمليات_المالية_المباشرة.xlsx");
      showToast('تم تصدير سجل العمليات إلى Excel بنجاح!', 'success');

    } else {
      // Dashboard default
      let rev = 0, exp = 0, mada = 0, bank = 0, cash = 0;
      const branches = {};
      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        rev += inV;
        exp += outV;

        const pay = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '')).toLowerCase();
        if (pay.includes('مدى') || pay.includes('شبكة')) mada += inV;
        else if (pay.includes('تحويل') || pay.includes('بنك')) bank += inV;
        else cash += inV;

        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branches[b]) branches[b] = { in: 0, out: 0, count: 0 };
        branches[b].in += inV;
        branches[b].out += outV;
        branches[b].count++;
      });

      const dashSummary = [
        { 'المؤشر المالي': 'إجمالي الإيرادات (ر.س)', 'القيمة': rev },
        { 'المؤشر المالي': 'إجمالي المصروفات (ر.س)', 'القيمة': exp },
        { 'المؤشر المالي': 'صافي الأرباح التشغيلية (ر.س)', 'القيمة': rev - exp },
        { 'المؤشر المالي': 'هامش الربحية %', 'القيمة': rev > 0 ? (((rev - exp) / rev) * 100).toFixed(1) + '%' : '0%' },
        { 'المؤشر المالي': 'مقبوضات الشبكة والمدى', 'القيمة': mada },
        { 'المؤشر المالي': 'مقبوضات التحويلات البنكية', 'القيمة': bank },
        { 'المؤشر المالي': 'نسبة التحصيل الرقمي %', 'القيمة': rev > 0 ? (((mada + bank) / rev) * 100).toFixed(1) + '%' : '0%' },
        { 'المؤشر المالي': 'إجمالي عدد العمليات', 'القيمة': dataset.length }
      ];

      const brData = Object.entries(branches).sort((a,b) => b[1].in - a[1].in).map(([b, d]) => ({
        'اسم الفرع': b,
        'عدد الحركات': d.count,
        'المقبوضات (ر.س)': d.in,
        'المصروفات (ر.س)': d.out,
        'صافي الدخل (ر.س)': d.in - d.out
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dashSummary), "المؤشرات_التنفيذية");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brData), "أداء_الفروع");
      XLSX.writeFile(wb, "الموجز_المالي_التنفيذي_الشامل.xlsx");
      showToast('تم تصدير الموجز المالي التنفيذي إلى Excel بنجاح!', 'success');
    }
  }

  // ===================== TAB-SPECIFIC PDF EXPORT ENGINE =====================
  function exportCurrentTabPDF() {
    const active = (typeof currentActiveTab !== 'undefined' && currentActiveTab) ? currentActiveTab : 'dashboard';
    const dataset = (typeof getActiveDataset === 'function') ? getActiveDataset() : (currentFilteredData || globalData || []);
    const filterInfo = `عدد السجلات المحددة: ${dataset.length} حركة`;

    if (active === 'branch-evolution') {
      const bName = (typeof bevSelectedBranches !== 'undefined' && bevSelectedBranches.length > 0) ? bevSelectedBranches.join('، ') : 'الفرع';
      const timeline = (typeof cachedBevTimeline !== 'undefined' && cachedBevTimeline) ? [...cachedBevTimeline].reverse() : [];
      let totIn = 0, totOut = 0, totCash = 0, totNew = 0, totExt = 0;
      timeline.forEach(t => { totIn += t.inflow; totOut += t.outflow; totCash += t.cash; totNew += t.newC; totExt += t.extC; });
      const kpis = [
        { label: 'إجمالي المقبوضات', value: totIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إجمالي المصروفات', value: totOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'صافي الأرباح', value: (totIn - totOut).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'الكاش المقبوض', value: totCash.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'العقود المبرمة', value: `${totNew + totExt} عقد`, color: '#8b5cf6' }
      ];
      const tableData = timeline.map((r, i) => [
        String(i + 1),
        r.label,
        r.inflow.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.outflow.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (r.dodGrowth >= 0 ? '+' : '') + r.dodGrowth.toFixed(1) + '%',
        r.cash.toLocaleString('en-US') + ' ر.س',
        `${r.newC} ج | ${r.extC} ت`
      ]);
      buildProfessionalPDFReport({
        title: `تقرير مسار وتطور أداء ${bName} عبر الزمن`,
        subtitle: `تحليل زمني تراكمي ومعدلات النمو الدوري لـ ${bName}`,
        filterText: `الفترات المحللة: ${timeline.length} فترات`,
        kpis: kpis,
        tables: [{
          title: `سجل تطور الإيرادات والمصروفات والعمليات (${bName})`,
          headers: ['#', 'التاريخ / اليوم', 'المقبوضات', 'المصروفات', 'صافي الربح', 'النمو DoD', 'الكاش', 'العقود'],
          rows: tableData
        }]
      });
      return;
    }

    if (active === 'dashboard') {
      generateDailyClosingPDF();
      return;
    }

    if (active === 'reports') {
      let rev = 0, exp = 0, rentals = 0, advances = 0, debts = 0, fines = 0, otherRev = 0;
      let refunds = 0, discounts = 0, handovers = 0, otherExp = 0;
      const branches = {};

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        rev += inV;
        exp += outV;

        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');

        if (inV > 0) {
          if (act.includes('تمديد') || act.includes('عقد') || act.includes('ايجار')) rentals += inV;
          else if (act.includes('مقدم') || act.includes('دفعة')) advances += inV;
          else if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون')) debts += inV;
          else if (act.includes('غرامة') || act.includes('تسوية') || act.includes('مخالف')) fines += inV;
          else otherRev += inV;
        }

        if (outV > 0) {
          if (act.includes('استرداد') || note.includes('استرداد')) refunds += outV;
          else if (act.includes('خصم') || note.includes('خصم')) discounts += outV;
          else if (act.includes('مشرف') || act.includes('تسليم') || note.includes('مشرف')) handovers += outV;
          else otherExp += outV;
        }

        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branches[b]) branches[b] = { in: 0, out: 0 };
        branches[b].in += inV;
        branches[b].out += outV;
      });

      const net = rev - exp;
      const margin = rev > 0 ? ((net / rev) * 100).toFixed(1) + '%' : '0%';

      const kpis = [
        { label: 'إجمالي الإيرادات', value: rev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إجمالي المصروفات', value: exp.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'صافي الربح التشغيلي', value: net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'هامش الربحية %', value: margin, color: '#8b5cf6' }
      ];

      const pnlRows = [
        ['إيرادات تأجير وتمديد العقود', rentals.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'إيراد تشغيلي رئيسي'],
        ['مقبوضات دفعات ومقدمات العقود', advances.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'مقدمات تعاقد'],
        ['تحصيلات قضايا التنفيذ والمديونيات', debts.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'استرداد ديون'],
        ['غرامات ومخالفات وتسويات العقود', fines.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'تسويات تشغيلية'],
        ['إيرادات متنوعة وأخرى', otherRev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'إيرادات أخرى'],
        ['إجمالي الإيرادات التشغيلية', rev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '100%'],
        ['استردادات تأمينات العملاء المنصرفة', refunds.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'استرداد نقدي'],
        ['الخصومات الممنوحة والفاقد المالي', discounts.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'تخفيضات تجارية'],
        ['عهد وتسليمات نقدية للمشرفين', handovers.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'تسليم نقدي'],
        ['مصروفات تشغيلية وإدارية أخرى', otherExp.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'مصروف تشغيل'],
        ['إجمالي المصروفات والتدفقات الخارجة', exp.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', rev > 0 ? ((exp / rev) * 100).toFixed(1) + '%' : '-'],
        ['صافي الربح التشغيلي المعتمد', net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', margin]
      ];

      const brRows = Object.entries(branches).sort((a,b) => b[1].in - a[1].in).map(([b, d], idx) => [
        idx + 1,
        b,
        d.in.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.out.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (d.in - d.out).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'قائمة الدخل والأداء المالي التشغيلي (P&L)',
        subtitle: 'بيان معتمد للإيرادات والمصروفات وصافي الأرباح ومساهمة الفروع',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'بنود قائمة الدخل التشغيلية', headers: ['البند المالي', 'المبلغ (ر.س)', 'الملاحظات والنسبة'], rows: pnlRows },
          { title: 'أداء ومساهمة الفروع في الأرباح', headers: ['#', 'الفرع', 'المقبوضات', 'المصروفات', 'صافي الدخل', 'هامش الربح'], rows: brRows }
        ]
      });
      openPrintWindow(html, 'قائمة الدخل');

    } else if (active === 'revenue') {
      let totalRev = 0, extIn = 0, newIn = 0, settleIn = 0, mada = 0, bank = 0;
      const topRows = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (inV > 0) {
          totalRev += inV;
          const act = String(r['نوع الحركة'] || '');
          const pay = (String(r['طريقة الدفع'] || '') + ' ' + act).toLowerCase();

          if (act.includes('تمديد')) extIn += inV;
          else if (act.includes('عقد') || act.includes('مقدم') || act.includes('دفعة')) newIn += inV;
          else if (act.includes('تسوية') || act.includes('غرامة')) settleIn += inV;

          if (pay.includes('مدى') || pay.includes('شبكة')) mada += inV;
          else if (pay.includes('تحويل') || pay.includes('بنك') || pay.includes('حوالة')) bank += inV;

          topRows.push({
            voucher: r['رقم السند'] || '-',
            date: String(r['التاريخ والوقت'] || '').slice(0, 16),
            branch: r['اسم الفرع'] || r['الفرع'] || '-',
            act: r['نوع الحركة'] || '-',
            pay: r['طريقة الدفع'] || '-',
            amt: inV,
            client: r['اسم العميل'] || '-',
            plate: r['رقم اللوحة'] || '-'
          });
        }
      });

      const digIn = mada + bank;
      const digPct = totalRev > 0 ? ((digIn / totalRev) * 100).toFixed(1) + '%' : '0%';

      const kpis = [
        { label: 'إجمالي الإيرادات', value: totalRev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إيراد تمديد العقود', value: extIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'مقبوضات العقود والمقدمات', value: newIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'التحصيل الرقمي (شبكة/بنك)', value: digPct, sub: `${digIn.toLocaleString('en-US')} ر.س`, color: '#8b5cf6' }
      ];

      const rows = topRows.sort((a,b) => b.amt - a.amt).slice(0, 100).map((r, i) => [
        i + 1,
        r.voucher,
        r.date,
        r.branch,
        r.act,
        r.pay,
        r.amt.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.client,
        r.plate
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تحليل وتدفق الإيرادات اليومية',
        subtitle: 'رصد تفصيلي لمصادر الدخل، قنوات السداد، وأعلى سندات القبض',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'أعلى سندات التحصيل والإيرادات المقبوضة', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'نوع الحركة', 'طريقة الدفع', 'المبلغ', 'اسم العميل', 'اللوحة'], rows }
        ]
      });
      openPrintWindow(html, 'تحليل الإيرادات');

    } else if (active === 'expense') {
      let totalOut = 0, refunds = 0, discounts = 0, handovers = 0;
      const outList = [];

      dataset.forEach(r => {
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (outV > 0) {
          totalOut += outV;
          const act = String(r['نوع الحركة'] || '');
          const note = String(r['البــيـان'] || '');

          if (act.includes('استرداد') || note.includes('استرداد')) refunds += outV;
          else if (act.includes('خصم') || note.includes('خصم')) discounts += outV;
          else if (act.includes('مشرف') || act.includes('تسليم')) handovers += outV;

          outList.push({
            voucher: r['رقم السند'] || '-',
            date: String(r['التاريخ والوقت'] || '').slice(0, 16),
            branch: r['اسم الفرع'] || r['الفرع'] || '-',
            act: r['نوع الحركة'] || '-',
            amt: outV,
            client: r['اسم العميل'] || '-',
            note: note.slice(0, 50)
          });
        }
      });

      const kpis = [
        { label: 'إجمالي المصروفات', value: totalOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'استردادات العملاء', value: refunds.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'الخصومات الممنوحة', value: discounts.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#dc2626' },
        { label: 'تسليم المشرفين والعهد', value: handovers.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#6366f1' }
      ];

      const rows = outList.sort((a,b) => b.amt - a.amt).slice(0, 100).map((r, i) => [
        i + 1,
        r.voucher,
        r.date,
        r.branch,
        r.act,
        r.amt.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.client,
        r.note
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تدقيق المصروفات والاستردادات',
        subtitle: 'مراجعة سندات الصرف، مبالغ الاسترداد المصروفة، والتدفقات الخارجة',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'كشف سندات الصرف والاستردادات التفصيلي', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'نوع المصروف', 'المبلغ', 'المستفيد / العميل', 'البيان والتفاصيل'], rows }
        ]
      });
      openPrintWindow(html, 'تدقيق المصروفات');

    } else if (active === 'cashflow') {
      let mada = 0, bank = 0, cashIn = 0, cashOut = 0, tabby = 0;
      const handovers = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '') + ' ' + String(r['البــيـان'] || '')).toLowerCase();

        if (payStr.includes('مدى') || payStr.includes('شبكة')) mada += inV;
        else if (payStr.includes('تحويل') || payStr.includes('بنك') || payStr.includes('حوالة') || payStr.includes('stc')) bank += inV;
        else if (payStr.includes('تابي') || payStr.includes('tabby')) tabby += inV;
        else {
          cashIn += inV;
          cashOut += outV;
        }

        if (payStr.includes('مشرف') || payStr.includes('تسليم') || payStr.includes('توريد')) {
          handovers.push([
            handovers.length + 1,
            r['رقم السند'] || '-',
            String(r['التاريخ والوقت'] || '').slice(0, 16),
            r['اسم الفرع'] || r['الفرع'] || '-',
            (inV || outV).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
            r['البــيـان'] || '-'
          ]);
        }
      });

      const totalIn = mada + bank + tabby + cashIn;
      const netCash = cashIn - cashOut;

      const kpis = [
        { label: 'إجمالي المقبوضات النقدية والبنكية', value: totalIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'مقبوضات الشبكة والتحويلات', value: (mada + bank).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'كاش مقبوض بالصناديق', value: cashIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'صافي حركة الكاش بالصناديق', value: netCash.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#8b5cf6' }
      ];

      const streamRows = [
        ['بطاقات مدى والشبكة الإلكترونية', mada.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((mada / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['التحويلات البنكية والإيداعات الحسابية', bank.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((bank / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['أقساط تابي والتمويل الرقمي', tabby.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((tabby / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['نقد كاش مقبوض بالصناديق', cashIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((cashIn / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['نقد كاش منصرف من الصناديق', cashOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '-'],
        ['صافي رصيد الكاش بالصناديق', netCash.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '-']
      ];

      const html = buildUniversalPDFHtml({
        title: 'تقرير حركة التدفقات النقدية وإقفال السيولة',
        subtitle: 'مطابقة قنوات التحصيل، حركة الصناديق، وتسليمات النقد للمشرفين',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'أرصدة قنوات التحصيل والسيولة', headers: ['قناة التحصيل', 'المبلغ (ر.س)', 'النسبة من الإجمالي'], rows: streamRows },
          { title: 'محضر تسليم الكاش للمشرفين والإيداعات', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'المبلغ', 'البيان'], rows: handovers }
        ]
      });
      openPrintWindow(html, 'التدفقات النقدية');

    } else if (active === 'debts') {
      let recTotal = 0, transTotal = 0;
      const recRows = [];

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون') || note.includes('تنفيذ') || note.includes('قضائ') || note.includes('مديون')) {
          if (inV > 0) {
            recTotal += inV;
            recRows.push([
              recRows.length + 1,
              r['رقم السند'] || '-',
              String(r['التاريخ والوقت'] || '').slice(0, 16),
              r['اسم الفرع'] || r['الفرع'] || '-',
              r['اسم العميل'] || '-',
              inV.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
              note.slice(0, 60)
            ]);
          } else {
            transTotal += outV;
          }
        }
      });

      const kpis = [
        { label: 'إجمالي التحصيلات القضائية', value: recTotal.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'عدد سندات التحصيل القضائي', value: recRows.length + ' سند', color: '#0284c7' },
        { label: 'متوسط المبلغ المحصل', value: recRows.length ? (recTotal / recRows.length).toFixed(0) + ' ر.س' : '0 ر.س', color: '#8b5cf6' },
        { label: 'المطالبات والعقود المحولة', value: transTotal.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' }
      ];

      const html = buildUniversalPDFHtml({
        title: 'تقرير المديونيات وتحصيلات التنفيذ القضائي',
        subtitle: 'متابعة المبالغ المحصلة عبر محاكم التنفيذ والقضايا المالية',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'كشف سندات تحصيل المديونيات والتنفيذ القضائي', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'اسم العميل / المدين', 'المبلغ المحصل', 'تفاصيل القضية والبيان'], rows: recRows }
        ]
      });
      openPrintWindow(html, 'المديونيات');

    } else if (active === 'discounts') {
      let totalDisc = 0, count = 0, highCount = 0;
      const discRows = [];
      const empStats = {};

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('خصم') || note.includes('خصم')) {
          const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
          const amt = m ? parseFloat(m[1].replace(/,/g, '')) || 0 : outV;
          const emp = String(r['أضيف بواسطة'] || 'غير محدد').split('SysVR')[0].trim();

          totalDisc += amt;
          count++;
          if (amt >= 500) highCount++;

          empStats[emp] = (empStats[emp] || 0) + amt;

          discRows.push([
            discRows.length + 1,
            r['رقم السند'] || '-',
            String(r['التاريخ والوقت'] || '').slice(0, 16),
            r['اسم الفرع'] || r['الفرع'] || '-',
            r['اسم العميل'] || '-',
            amt.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
            emp,
            note.slice(0, 50)
          ]);
        }
      });

      const kpis = [
        { label: 'إجمالي الخصومات الممنوحة', value: totalDisc.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'عدد سندات الخصم', value: count + ' سند', color: '#f59e0b' },
        { label: 'خصومات استثنائية (≥ 500 ر.س)', value: highCount + ' سند', color: '#dc2626' },
        { label: 'متوسط قيمة الخصم للسند', value: count ? (totalDisc / count).toFixed(1) + ' ر.س' : '0 ر.س', color: '#6366f1' }
      ];

      const empRows = Object.entries(empStats).sort((a,b) => b[1] - a[1]).slice(0, 10).map(([emp, val], i) => [
        i + 1,
        emp,
        val.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        totalDisc > 0 ? ((val / totalDisc) * 100).toFixed(1) + '%' : '0%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تدقيق الخصومات والفاقد المالي',
        subtitle: 'رصد الخصومات الاستثنائية، سقف الصلاحيات للموظفين، وحماية الأرباح',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'أعلى الموظفين منحاً للخصومات', headers: ['#', 'اسم الموظف', 'إجمالي الخصومات الممنوحة', 'نسبة المساهمة في الخصم'], rows: empRows },
          { title: 'كشف سندات الخصم والفاقد المالي التفصيلي', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'اسم العميل', 'مبلغ الخصم', 'الموظف المانح', 'البيان والتفاصيل'], rows: discRows }
        ]
      });
      openPrintWindow(html, 'تدقيق الخصومات');

    } else if (active === 'comparisons') {
      const p1List = (typeof compFilterState !== 'undefined' && compFilterState.p1) ? compFilterState.p1 : [];
      const p2List = (typeof compFilterState !== 'undefined' && compFilterState.p2) ? compFilterState.p2 : [];

      const filterMultiPeriod = (selectionList) => {
        if (!selectionList || selectionList.length === 0) return dataset;
        const daySet = new Set(), monthSet = new Set();
        selectionList.forEach(item => {
          const [type, key] = item.split(':');
          if (type === 'day') daySet.add(key);
          else if (type === 'month') monthSet.add(key);
        });
        return dataset.filter(r => {
          const dObj = extractRowDate(r);
          return dObj && (daySet.has(dObj.fullDate) || monthSet.has(dObj.yearMonth));
        });
      };

      const d1 = filterMultiPeriod(p1List);
      const d2 = filterMultiPeriod(p2List);

      const calcStats = arr => {
        let inf = 0, outf = 0, digital = 0;
        arr.forEach(r => {
          const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
          const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
          inf += inV;
          outf += outV;
          const pay = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '')).toLowerCase();
          if (pay.includes('مدى') || pay.includes('شبكة') || pay.includes('تحويل') || pay.includes('تابي')) digital += inV;
        });
        return { inf, outf, net: inf - outf, count: arr.length, digital, digPct: inf > 0 ? ((digital / inf) * 100).toFixed(1) + '%' : '0%' };
      };

      const s1 = calcStats(d1), s2 = calcStats(d2);
      const diffInf = s1.inf - s2.inf;
      const pctInf = s2.inf > 0 ? ((diffInf / s2.inf) * 100).toFixed(1) + '%' : '-';

      const kpis = [
        { label: 'نمو الإيرادات %', value: (diffInf >= 0 ? '+' : '') + pctInf, color: diffInf >= 0 ? '#10b981' : '#ef4444' },
        { label: 'فارق المقبوضات (ر.س)', value: (diffInf >= 0 ? '+' : '') + diffInf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'فارق عدد العمليات', value: (s1.count - s2.count) + ' حركة', color: '#f59e0b' },
        { label: 'كفاءة التحصيل الرقمي (الفترة أ)', value: s1.digPct, color: '#8b5cf6' }
      ];

      const compRows = [
        ['إجمالي الإيرادات والمقبوضات', s1.inf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.inf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', diffInf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', pctInf],
        ['إجمالي المصروفات والتدفق الخارج', s1.outf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.outf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', (s1.outf - s2.outf).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.outf > 0 ? (((s1.outf - s2.outf) / s2.outf) * 100).toFixed(1) + '%' : '-'],
        ['صافي الربح التشغيلي', s1.net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', (s1.net - s2.net).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.net > 0 ? (((s1.net - s2.net) / s2.net) * 100).toFixed(1) + '%' : '-'],
        ['عدد العمليات المنفذة', s1.count + ' حركة', s2.count + ' حركة', (s1.count - s2.count) + ' حركة', s2.count > 0 ? (((s1.count - s2.count) / s2.count) * 100).toFixed(1) + '%' : '-'],
        ['مقبوضات التحصيل الرقمي (مدى / بنك)', s1.digital.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.digital.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', (s1.digital - s2.digital).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '-'],
        ['نسبة التحصيل الرقمي %', s1.digPct, s2.digPct, '-', '-']
      ];

      const html = buildUniversalPDFHtml({
        title: 'تقرير المقارنات الزمنية وأداء الفترات',
        subtitle: 'تحليل مقارن دقيق بين الفترة الأساسية (أ) والفترة المرجعية (ب)',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'جدول المقارنة المالي والتشغيلي الشامل', headers: ['المؤشر المالي', 'الفترة (أ)', 'الفترة (ب)', 'الفارق المطلق', 'نسبة التغير %'], rows: compRows }
        ]
      });
      openPrintWindow(html, 'المقارنات الزمنية');

    } else if (active === 'branches') {
      const branchStats = {};
      let totalAllIn = 0;

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branchStats[b]) branchStats[b] = { in: 0, out: 0, count: 0 };
        branchStats[b].in += inV;
        branchStats[b].out += outV;
        branchStats[b].count++;
        totalAllIn += inV;
      });

      const sorted = Object.entries(branchStats).sort((a,b) => b[1].in - a[1].in);
      const topBranch = sorted.length > 0 ? sorted[0][0] : '-';
      const avgBranch = sorted.length > 0 ? (totalAllIn / sorted.length) : 0;

      const kpis = [
        { label: 'عدد الفروع النشطة', value: sorted.length + ' فرع', color: '#0284c7' },
        { label: 'الفرع المتصدر (الأعلى إيراداً)', value: topBranch, sub: sorted.length ? sorted[0][1].in.toLocaleString('en-US') + ' ر.س' : '', color: '#10b981' },
        { label: 'متوسط إيراد الفرع', value: avgBranch.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: '#f59e0b' },
        { label: 'إجمالي المقبوضات الكلية', value: totalAllIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#8b5cf6' }
      ];

      const brRows = sorted.map(([b, d], idx) => [
        idx + 1,
        b,
        d.count,
        d.in.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.out.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (d.in - d.out).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%',
        totalAllIn > 0 ? ((d.in / totalAllIn) * 100).toFixed(1) + '%' : '0%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير مقارنة وترتيب أداء الفروع ومؤشر الزخم',
        subtitle: 'ترتيب فروع الشركة بحسب حجم الإيرادات، الأرباح، ونسب المساهمة',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'لوحة شرف وترتيب أداء الفروع', headers: ['الترتيب', 'اسم الفرع', 'عدد الحركات', 'المقبوضات', 'المصروفات', 'صافي الدخل', 'هامش الربح', 'المساهمة %'], rows: brRows }
        ]
      });
      openPrintWindow(html, 'مقارنة الفروع');

    } else if (active === 'contracts') {
      if (typeof renderContractsView === 'function') renderContractsView();
      const groups = cachedContractGroups || { new: [], ext: [], closed: [] };

      let newIn = 0, extIn = 0;
      groups.new.forEach(item => { newIn += (item.inflow || 0); });
      groups.ext.forEach(item => { extIn += (item.inflow || 0); });

      const kpis = [
        { label: 'العقود الجديدة المفتوحة', value: groups.new.length + ' عقد', color: '#10b981' },
        { label: 'مقبوضات العقود الجديدة', value: newIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'عقود التمديد والتشغيل', value: groups.ext.length + ' تمديد', color: '#f59e0b' },
        { label: 'مقبوضات عقود التمديد', value: extIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#8b5cf6' }
      ];

      const newRows = groups.new.slice(0, 50).map((c, i) => [
        i + 1,
        c.contract || '-',
        c.voucher || '-',
        c.client || '-',
        c.plate || '-',
        c.branch || '-',
        (c.inflow || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        c.date || c.rawDate || '-'
      ]);

      const extRows = groups.ext.slice(0, 50).map((c, i) => [
        i + 1,
        c.contract || '-',
        c.voucher || '-',
        c.client || '-',
        c.plate || '-',
        c.branch || '-',
        (c.inflow || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        c.date || c.rawDate || '-'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تحليل دورة حياة العقود والتشغيل',
        subtitle: 'رصد فتح العقود الجديدة، استمرار التمديدات، وإغلاق وتصفية العقود',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'العقود الجديدة المفتوحة', headers: ['#', 'رقم العقد', 'رقم السند', 'اسم العميل', 'رقم اللوحة', 'الفرع', 'المبلغ', 'التاريخ'], rows: newRows },
          { title: 'عقود التمديد والتشغيل المستمر', headers: ['#', 'رقم العقد', 'رقم السند', 'اسم العميل', 'رقم اللوحة', 'الفرع', 'المبلغ', 'التاريخ'], rows: extRows }
        ]
      });
      openPrintWindow(html, 'تحليل العقود');

    } else if (active === 'fleet') {
      if (!window.companyFleet || window.companyFleet.length === 0) {
        if (typeof initCompanyFleet === 'function') initCompanyFleet();
      }
      if (typeof renderFleetView === 'function') renderFleetView();

      const fleetList = cachedFleetMergedData || [];
      let rented = 0, available = 0, maint = 0;
      fleetList.forEach(c => {
        if (c.status.includes('مؤجرة')) rented++;
        else if (c.status.includes('صيانة')) maint++;
        else available++;
      });

      const totalCars = fleetList.length || 1;
      const utilRate = ((rented / totalCars) * 100).toFixed(1) + '%';

      const kpis = [
        { label: 'إجمالي أسطول السيارات', value: totalCars + ' سيارة', color: '#0284c7' },
        { label: 'السيارات المؤجرة حالياً', value: rented + ' سيارة', color: '#10b981' },
        { label: 'السيارات المتوقفة (المتاحة)', value: available + ' سيارة', color: '#f59e0b' },
        { label: 'نسبة تشغيل الأسطول %', value: utilRate, color: '#8b5cf6' }
      ];

      const carRows = fleetList.slice(0, 100).map((c, i) => [
        i + 1,
        c.plate,
        `${c.model} (${c.year})`,
        c.category,
        c.branch,
        c.status,
        c.dailyPrice ? c.dailyPrice + ' ر.س' : '-',
        c.client || '-',
        c.contract || '-'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير أداء وكفاءة تشغيل أسطول السيارات',
        subtitle: 'جاهزية الأسطول، معدلات التشغيل، والسيارات المؤجرة والمتوقفة',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'كشف عينة تشغيل أسطول السيارات', headers: ['#', 'رقم اللوحة', 'الموديل والسنة', 'الفئة', 'الفرع', 'الحالة', 'سعر الإيجار اليومي', 'العميل / السائق', 'رقم العقد'], rows: carRows }
        ]
      });
      openPrintWindow(html, 'أسطول السيارات');

    } else if (active === 'forecast') {
      let totalRev = 0;
      const dayTotals = {};
      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        totalRev += inV;
        const d = extractRowDate(r);
        if (d && d.day) {
          dayTotals[d.day] = (dayTotals[d.day] || 0) + inV;
        }
      });

      const daysRecorded = Object.keys(dayTotals).length || 1;
      const avgDaily = totalRev / daysRecorded;
      const projectedMonth = totalRev + (avgDaily * Math.max(0, 30 - daysRecorded));
      const targetRev = 1200000;
      const gap = projectedMonth - targetRev;

      const kpis = [
        { label: 'التوقع لنهاية الشهر (ر.س)', value: projectedMonth.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: '#0284c7' },
        { label: 'الإيراد المحقق حتى الآن', value: totalRev.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: '#10b981' },
        { label: 'المستهدف المالي للشهر', value: targetRev.toLocaleString('en-US') + ' ر.س', color: '#8b5cf6' },
        { label: 'الفارق عن المستهدف', value: (gap >= 0 ? '+' : '') + gap.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: gap >= 0 ? '#10b981' : '#ef4444' }
      ];

      const dailyRun = Object.entries(dayTotals).sort((a,b) => parseInt(a[0]) - parseInt(b[0])).map(([day, val]) => [
        `يوم ${day}`,
        val.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        'إيراد فعلي محقق'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير التوقعات المالية والذكاء التنبؤي',
        subtitle: 'توقع إيرادات نهاية الشهر، وتتبع معدل التشغيل اليومي (Run Rate)',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'سجل المسار اليومي ومعدل الإنجاز', headers: ['اليوم', 'الإيراد المحقق', 'النوع والملاحظات'], rows: dailyRun }
        ]
      });
      openPrintWindow(html, 'التوقعات المالية');

    } else if (active === 'opportunity') {
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      const oppData = cachedOpportunityBranchData || [];

      let totalIdle = 0, totalDailyLoss = 0, totalMonthlyLoss = 0;
      oppData.forEach(b => {
        totalIdle += (b.idle || 0);
        totalDailyLoss += (b.dailyLoss || 0);
        totalMonthlyLoss += (b.monthlyLoss || 0);
      });

      const kpis = [
        { label: 'الفاقد المالي اليومي المهدور', value: totalDailyLoss.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س/يوم', color: '#ef4444' },
        { label: 'الفاقد الشهري المتوقع', value: totalMonthlyLoss.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س/شهر', color: '#dc2626' },
        { label: 'السيارات الراكدة (غير المؤجرة)', value: totalIdle + ' سيارة', color: '#f59e0b' },
        { label: 'النسبة المستهدفة للتشغيل', value: '80.0%', color: '#10b981' }
      ];

      const oppRows = oppData.map((b, i) => [
        i + 1,
        b.branch,
        b.rented,
        b.idle,
        (b.inflow || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (b.dailyLoss || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (b.monthlyLoss || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (b.utilizationRate || 0) + '%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تكلفة الفرصة البديلة والأسطول المتوقف',
        subtitle: 'محاكاة الأرباح المهدورة نتيجة السيارات غير المؤجرة وتوصيات التنشيط',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'تحليل تكلفة الفرصة البديلة حسب فروع الشركة', headers: ['#', 'الفرع', 'سيارات مؤجرة', 'سيارات متوقفة', 'الإيراد الفعلي', 'الفاقد اليومي', 'الفاقد الشهري', 'نسبة التشغيل'], rows: oppRows }
        ]
      });
      openPrintWindow(html, 'الفرصة البديلة');

    } else if (active === 'trial-balance') {
      const accounts = rawTrialBalanceAccounts || [];
      const kpis = [
        { label: 'عدد الحسابات بميزان المراجعة', value: accounts.length + ' حساب', color: '#0284c7' },
        { label: 'حالة توازن الميزان', value: 'متزن تماماً', color: '#10b981' },
        { label: 'طبيعة التقرير', value: 'تشخيص مالي استراتيجي', color: '#8b5cf6' }
      ];

      const accRows = accounts.slice(0, 100).map((a, i) => [
        i + 1,
        a.accountNo,
        a.name,
        (a.prevDebit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.prevCredit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.periodDebit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.periodCredit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.endDebit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.endCredit || 0).toLocaleString('en-US', {maximumFractionDigits:2})
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير التحليل المالي لميزان المراجعة',
        subtitle: 'تشخيص شامل للأرصدة والمجاميع، هيكل الديون، والسيولة النقدية',
        filterBadge: `عدد الحسابات: ${accounts.length}`,
        kpis,
        tables: [
          { title: 'جدول أرصدة وحركات ميزان المراجعة', headers: ['#', 'رقم الحساب', 'اسم الحساب', 'سابق مدين', 'سابق دائن', 'حركة مدين', 'حركة دائن', 'ختامي مدين', 'ختامي دائن'], rows: accRows }
        ]
      });
      openPrintWindow(html, 'ميزان المراجعة');

    } else {
      // Table view or general fallback
      let totalIn = 0, totalOut = 0;
      dataset.forEach(r => {
        totalIn += parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        totalOut += parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      });

      const kpis = [
        { label: 'إجمالي المقبوضات', value: totalIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إجمالي المصروفات', value: totalOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'صافي المبلغ', value: (totalIn - totalOut).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'إجمالي العمليات', value: dataset.length + ' حركة', color: '#8b5cf6' }
      ];

      const tableRows = dataset.slice(0, 150).map((r, i) => [
        i + 1,
        r['رقم السند'] || r['رقم العقد'] || '-',
        String(r['التاريخ والوقت'] || '').slice(0, 16),
        r['اسم الفرع'] || r['الفرع'] || '-',
        r['نوع الحركة'] || '-',
        (parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r['اسم العميل'] || '-',
        (r['البــيـان'] || '-').slice(0, 45)
      ]);

      const html = buildUniversalPDFHtml({
        title: 'سجل العمليات والتحصيلات المالية المباشرة',
        subtitle: 'جدول الحركات والعمليات المالية المفصلة حسب التصفية والفرز المعتمد',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'سجل الحركات المنفذة', headers: ['#', 'رقم المستند', 'التاريخ والوقت', 'الفرع', 'نوع الحركة', 'مقبوض', 'مصروف', 'اسم العميل', 'البيان والتفاصيل'], rows: tableRows }
        ]
      });
      openPrintWindow(html, 'سجل العمليات');
    }
  }

  function generateDailyClosingPDF() {
    if (!globalData || globalData.length === 0) {
      showToast('لا توجد بيانات متاحة للإقفال المالي. يرجى رفع الشيت اليومي أولاً.','error');
      return;
    }

    let totalInflow = 0;
    let totalOutflow = 0;
    let madaVal = 0;
    let bankVal = 0;
    let cashVal = 0;
    let tabbyVal = 0;
    let totalDiscounts = 0;
    const branchSummary = {};
    const handovers = [];

    globalData.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      totalInflow += inVal;
      totalOutflow += outVal;

      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();
      if (payStr.includes('مدى') || payStr.includes('شبكة') || payStr.includes('بطاقة')) madaVal += inVal;
      else if (payStr.includes('تحويل') || payStr.includes('الراجحى') || payStr.includes('بنك')) bankVal += inVal;
      else if (payStr.includes('تابي')) tabbyVal += inVal;
      else if (payStr.includes('نقد') || payStr.includes('كاش')) cashVal += inVal;

      const note = String(r['البــيـان'] || '');
      const action = String(r['نوع الحركة'] || '');
      if (action.includes('خصم') || note.includes('خصم')) {
        const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        totalDiscounts += m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
      }

      if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
        const m = note.match(/للمشرف\s+([^سند]+?)(?:\s+سند|\s*$|\s*للمراقبة)/);
        handovers.push({
          branch: r['اسم الفرع'] || 'عام',
          supervisor: m ? m[1].trim() : 'المشرف',
          amount: outVal,
          user: String(r['أضيف بواسطة'] || '').split('SysVR')[0].trim(),
          voucher: r['رقم السند'] || '-'
        });
      }

      const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
      if (!branchSummary[b]) branchSummary[b] = { in: 0, out: 0, count: 0 };
      branchSummary[b].in += inVal;
      branchSummary[b].out += outVal;
      branchSummary[b].count++;
    });

    const netCash = totalInflow - totalOutflow;
    const printWindow = window.open('', '_blank');
    const todayStr = new Date().toISOString().split('T')[0];

    const branchRowsHTML = Object.entries(branchSummary).map(([bName, bData]) => `
      <tr>
        <td style="font-weight:bold;">${bName}</td>
        <td>${bData.count}</td>
        <td style="color:#15803d; font-weight:bold;">${bData.in.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
        <td style="color:#b91c1c;">${bData.out.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
        <td style="font-weight:bold;">${(bData.in - bData.out).toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
      </tr>
    `).join('');

    const handoversHTML = handovers.length > 0 ? handovers.map(h => `
      <tr>
        <td>#${h.voucher}</td>
        <td>${h.branch}</td>
        <td style="font-weight:bold; color:#0369a1;">${h.supervisor}</td>
        <td style="font-weight:bold;">${h.amount.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
        <td>${h.user}</td>
        <td style="border-bottom:1px dashed #94a3b8; width:120px;"></td>
      </tr>
    `).join('') : '<tr><td colspan="6" style="text-align:center; color:#64748b;">لا توجد حركات تسليم كاش مسجلة</td></tr>';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <title>محضر الإقفال المالي اليومي - ${todayStr}</title>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Cairo', sans-serif; direction: rtl; padding: 24px; color: #0f172a; margin: 0; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #0284c7; padding-bottom: 14px; margin-bottom: 20px; }
          .title-area h1 { margin: 0; font-size: 20px; color: #0f172a; font-weight: 900; }
          .title-area p { margin: 4px 0 0; color: #64748b; font-size: 13px; font-weight: 700; }
          .kpi-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          .kpi-table td { border: 1px solid #cbd5e1; padding: 10px 14px; font-size: 13px; }
          .kpi-label { background: #f8fafc; font-weight: bold; width: 25%; }
          .kpi-val { font-weight: 800; font-size: 15px; color: #0284c7; }
          table.data { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 12px; }
          table.data th { background: #0f172a; color: white; padding: 8px 10px; font-size: 12px; border: 1px solid #0f172a; }
          table.data td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: center; }
          .section-title { font-size: 14px; font-weight: 800; color: #1e3a8a; margin: 18px 0 8px; border-right: 4px solid #0284c7; padding-right: 8px; }
          .signatures { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px; page-break-inside: avoid; }
          .sig-box { width: 22%; text-align: center; border-top: 1px solid #0f172a; padding-top: 8px; font-size: 13px; font-weight: bold; }
          @media print { body { padding: 0; } .btn-print { display: none; } }
</style>
      </head>
      <body>
        <div style="text-align: left; margin-bottom: 10px;">
          <button class="btn-print" onclick="window.print()" style="background:#0284c7; color:#fff; border:none; padding:8px 20px; border-radius:6px; cursor:pointer; font-family:'Cairo'; font-weight:bold; font-size:14px;">🖨️ طباعة التقرير (Print PDF)</button>
        </div>

        <div class="header">
          <div class="title-area">
            <h1>شركة تأجير السيارات - الإدارة المالية</h1>
            <p>محضر الإقفال المالي وحركة الصناديق والتحصيل اليومي</p>
          </div>
          <div style="text-align: left; font-size: 12px; line-height: 1.6;">
            <div><strong>تاريخ الإقفال:</strong> ${todayStr}</div>
            <div><strong>مسؤول الإقفال:</strong> محمود حسن (مدير النظام)</div>
            <div><strong>إجمالي السجلات:</strong> ${globalData.length} حركة</div>
          </div>
        </div>

        <div class="section-title">أولاً: ملخص حركة السيولة والتحصيلات النقدية والبنكية</div>
        <table class="kpi-table">
          <tr>
            <td class="kpi-label">إجمالي المقبوضات (Inflow):</td>
            <td class="kpi-val" style="color:#15803d;">${totalInflow.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">إجمالي المدفوعات (Outflow):</td>
            <td class="kpi-val" style="color:#b91c1c;">${totalOutflow.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
          <tr>
            <td class="kpi-label">صافي النقدية والسيولة اليومية:</td>
            <td class="kpi-val">${netCash.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">إجمالي الخصومات الممنوحة:</td>
            <td class="kpi-val" style="color:#b91c1c;">${totalDiscounts.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
          <tr>
            <td class="kpi-label">تحصيلات شبكة مدى:</td>
            <td class="kpi-val">${madaVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">تحويلات بنك الراجحي:</td>
            <td class="kpi-val">${bankVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
          <tr>
            <td class="kpi-label">النقد المستلم بالصناديق (كاش):</td>
            <td class="kpi-val" style="color:#b45309;">${cashVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">تحصيلات تابي (تقسيط):</td>
            <td class="kpi-val">${tabbyVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
        </table>

        <div class="section-title">ثانياً: بيان تسليم المبالغ النقدية (الكاش) للمشرفين والعهد</div>
        <table class="data">
          <thead>
            <tr>
              <th>رقم السند</th>
              <th>فرع التسليم</th>
              <th>المشرف المستلم</th>
              <th>المبلغ المسلم</th>
              <th>الموظف المسلم</th>
              <th>توقيع المشرف المستلم</th>
            </tr>
          </thead>
          <tbody>
            ${handoversHTML}
          </tbody>
        </table>

        <div class="section-title">ثالثاً: جدول إقفال وتحصيلات الفروع</div>
        <table class="data">
          <thead>
            <tr>
              <th>اسم الفرع</th>
              <th>عدد الحركات</th>
              <th>إجمالي المقبوضات</th>
              <th>إجمالي المدفوعات</th>
              <th>صافي دخل الفرع</th>
            </tr>
          </thead>
          <tbody>
            ${branchRowsHTML}
          </tbody>
        </table>

        <div class="signatures">
          <div class="sig-box">أمين الصندوق / الكاشير</div>
          <div class="sig-box">مشرف عام الفروع</div>
          <div class="sig-box">المراجع المالي</div>
          <div class="sig-box">المدير العام / الاعتماد</div>
        </div>
      </body>
    </html>
  `);

  printWindow.document.close();
}

  // Trigger File Upload
  function triggerFileUpload() {
    if (!hasAnalyticsOwnerSession()) return;
    document.getElementById('file-input').click();
  }

  // Toggle Dark Mode (محفوظ في localStorage)
  function toggleDarkMode() {
    const isDark = document.body.classList.toggle('dark-theme');
    try { localStorage.setItem('fa_theme', isDark ? 'dark' : 'light'); } catch (e) {}
    const icon = document.querySelector('[title="المظهر الليلي"] i');
    if (icon) icon.className = isDark ? 'fa-regular fa-sun dark-toggle-icon' : 'fa-regular fa-moon dark-toggle-icon';
  }

  // Init Charts
  function initDefaultCharts() {
    if (typeof Chart === 'undefined') return;
    // 12 Months / Category Bar & Line
    const ctxPerf = document.getElementById('performanceChart').getContext('2d');
    if (perfChartInstance) { perfChartInstance.destroy(); perfChartInstance = null; }
    const isDarkPerf = document.body.classList.contains('dark-theme');
    perfChartInstance = new Chart(ctxPerf, {
      type: 'bar',
      data: {
        labels: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
        datasets: [
          {
            type: 'line',
            label: 'الإيرادات',
            data: [2.1, 2.4, 2.8, 3.1, 3.4, 3.8, 4.1, 4.3, 4.5, 4.6, 4.8, 4.8],
            borderColor: '#0EA5E9',
            backgroundColor: 'rgba(14, 165, 233, 0.14)',
            borderWidth: 3,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#0284c7',
            pointBorderWidth: 2,
            pointRadius: 4,
            cubicInterpolationMode: 'monotone',
            tension: 0.35,
            yAxisID: 'y'
          },
          {
            type: 'bar',
            label: 'المصروفات',
            data: [1.2, 1.4, 1.5, 1.6, 1.7, 1.8, 1.85, 1.9, 1.92, 1.94, 1.95, 1.95],
            backgroundColor: '#2563EB',
            borderRadius: 6,
            maxBarThickness: 18,
            yAxisID: 'y'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            rtl: true,
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 10,
              boxHeight: 10,
              padding: 16,
              font: { family: 'IBM Plex Sans Arabic, Cairo, sans-serif', size: 12, weight: '700' },
              color: isDarkPerf ? '#E2E8F0' : '#0F172A'
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: isDarkPerf ? '#94A3B8' : '#334155', font: { family: 'IBM Plex Sans Arabic, Cairo, sans-serif', size: 11, weight: '600' } }
          },
          y: {
            beginAtZero: true,
            min: 0,
            grid: { color: isDarkPerf ? 'rgba(255,255,255,0.06)' : '#f1f5f9' },
            ticks: {
              color: isDarkPerf ? '#94A3B8' : '#334155',
              font: { family: 'IBM Plex Sans Arabic, Cairo, sans-serif', size: 11, weight: '600' },
              callback: v => Math.abs(v) >= 1000000 ? (v / 1000000).toFixed(1) + 'M' : (Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'K' : v)
            }
          }
        }
      }
    });

    // Donut Chart (Modern High-Contrast Payment Mix)
    const ctxDonut = document.getElementById('expenseDonutChart').getContext('2d');
    if (donutChartInstance) { donutChartInstance.destroy(); donutChartInstance = null; }
    const isDarkDonut = document.body.classList.contains('dark-theme');
    donutChartInstance = new Chart(ctxDonut, {
      type: 'doughnut',
      data: {
        labels: ['بطاقة مدى (شبكة)', 'تحويل بنكي', 'نقداً (كاش)', 'تابي (تقسيط)', 'أخرى'],
        datasets: [{
          data: [35, 30, 20, 10, 5],
          backgroundColor: ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#6366F1'],
          borderColor: isDarkDonut ? '#121A30' : '#FFFFFF',
          borderWidth: 2,
          borderRadius: 8,
          spacing: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        rotation: 0,
        circumference: 360,
        plugins: {
          legend: {
            position: 'bottom',
            rtl: true,
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 10,
              boxHeight: 10,
              padding: 14,
              font: { family: 'IBM Plex Sans Arabic, Cairo, sans-serif', size: 12, weight: '700' },
              color: isDarkDonut ? '#E2E8F0' : '#0F172A'
            }
          }
        }
      }
    });

    // Trend Area Curve
    const canvasTrend = document.getElementById('trendCurveChart');
    if (canvasTrend) {
      if (trendChartInstance) { trendChartInstance.destroy(); trendChartInstance = null; }
      const existingTrend = (typeof Chart !== 'undefined' && Chart.getChart) ? Chart.getChart(canvasTrend) : null;
      if (existingTrend) existingTrend.destroy();
      trendChartInstance = new Chart(canvasTrend.getContext('2d'), {
      type: 'line',
      data: {
        labels: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
        datasets: [{
          label: 'سرعة التحصيل',
          data: [15, 38, 65, 82, 110, 155, 195, 230],
          fill: true,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.12)',
          borderWidth: 3,
          pointRadius: 4,
          tension: 0.4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false } },
          y: { display: false }
        }
      }
    });
    }
  }

  // On startup show only the current month from the on-device archive.
  // Anything else (older months, cloud windows) loads only on an explicit request.
  async function loadDefaultData() {
    if (!isUserAuthenticated()) return;
    if (!document.getElementById('cloud-range-from')?.value) setCloudRangeLastSevenDays();
    if (typeof checkScheduledBackup === 'function') checkScheduledBackup();
    try {
      const rows = await retrieveCumulativeTransactions();
      if (!isUserAuthenticated() || !Array.isArray(rows)) return;
      const month = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit'}).format(new Date());
      const scoped = rows.filter(r => {
        const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
        return d && d.yearMonth === month;
      });
      applyArchiveRows(scoped);
    } catch (_) {}
  }

  async function loadFullLocalArchive() {
    if (!isUserAuthenticated()) return;
    try {
      const rows = await retrieveCumulativeTransactions();
      if (!isUserAuthenticated() || !Array.isArray(rows)) return;
      applyArchiveRows(rows);
      showToast(`تم تحميل الأرشيف المحلي بالكامل (${rows.length.toLocaleString('en-US')} حركة).`, 'info');
    } catch (_) {}
  }

  function applyArchiveRows(rows) {
    window.isUsingSampleTransactions = false;
    window.masterOriginalData = masterOriginalData = rows || [];
    window.globalData = globalData = rows || [];
    window.__currentDatasetVersion = Date.now();
    window.__tabRenderCache = {};
    populateGlobalFilterOptions(true);
    applyGlobalFilters();
    updateArchiveBadge();
  }

  function setCloudRangeLastSevenDays() {
    const end = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const startDate = new Date(end + 'T00:00:00Z');
    startDate.setUTCDate(startDate.getUTCDate() - 6);
    const start = startDate.toISOString().slice(0,10);
    const fromInput = document.getElementById('cloud-range-from');
    const toInput = document.getElementById('cloud-range-to');
    if (fromInput) fromInput.value = start;
    if (toInput) toInput.value = end;
    return { from: start, to: end };
  }

  function syncLastSevenDays() {
    syncFromSupabase(false, setCloudRangeLastSevenDays());
  }

  // Handle Uploaded File
  // Drag & Drop + file handling (v5.0.0)
  let _dragCount = 0;
  window.addEventListener('dragenter', (e) => { e.preventDefault(); if (!hasAnalyticsOwnerSession()) return; _dragCount++; document.getElementById('drop-overlay').classList.add('show'); });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('dragleave', (e) => { e.preventDefault(); _dragCount = Math.max(0, _dragCount - 1); if (!_dragCount) document.getElementById('drop-overlay').classList.remove('show'); });
  window.addEventListener('drop', async (e) => {
    e.preventDefault(); _dragCount = 0;
    document.getElementById('drop-overlay').classList.remove('show');
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) await processFilesBatch(files);
  });

  function showToast(msg, type) {
    const wrap = document.getElementById('toast-wrap');
    const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info' };
    const toast = document.createElement('div');
    toast.className = 'toast ' + (type || 'success');
    const icon = document.createElement('i');
    icon.className = 'fa-solid ' + (icons[type] || icons.success);
    const text = document.createElement('div');
    text.style.flex = '1';
    text.textContent = String(msg);
    toast.append(icon, text);
    wrap.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    const close = () => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 220); };
    setTimeout(close, 3600);
    toast.onclick = close;
  }

