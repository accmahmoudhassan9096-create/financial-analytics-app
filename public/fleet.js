  // fleet.js — وحدة الأسطول: أسطول الشركة والأسعار اليومية والأداء (app.js 10744-12271).
// Fleet module: company fleet, daily rates, fleet performance. Source: app.js lines 10744-12271.
// ===================== COMPANY FLEET & DAILY RATES ENGINE =====================
  window.companyFleet = [];
  let fleetBranchChartInstance = null;
  let fleetTopCarsChartInstance = null;
  let cachedFleetMergedData = [];

  function triggerFleetUpload() {
    const inp = document.getElementById('fleet-file-input');
    if (inp) inp.click();
  }

  function normalizePlate(v) {
    // تزيل فواصل التنسيق الخفية (RLM/ZWJ) وتحول الأرقام العربية ٠١٢٣… للاتينية
    // فقط — ملف النتائج فيه 52 لوحة تنتهي بـ RLM وكانت تُرفض في الفحص قديماً.
    return String(v || '').replace(/[\s\-\_\u200B-\u200F\uFEFF\u061C\u2066-\u206F]/g, '').trim()
      .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[أإآ]/g,'ا').toUpperCase();
  }
function handleFleetFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!/\.(xlsx|xls|xml|csv|txt)$/i.test(file.name)) {
      showToast('يرجى اختيار ملف أكسل (.xlsx/.xls) أو XML أو CSV.', 'error');
      return;
    }

    showToast(`جارِ قراءة وفحص ملف أسطول السيارات (${file.name})...`, 'info', 4000);
    Stethoscope.log(`بدء قراءة ملف أسطول السيارات: ${file.name}`);

    const reader = new FileReader();
    reader.onload = function(evt) {
      try {
        const buffer = evt.target.result;
        let isXml = false;
        const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
        let sampleText = '';
        try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (err) {}
        if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
          isXml = true;
        }

        let json = [];
        if (isXml) {
          const fullText = new TextDecoder('utf-8').decode(buffer);
          json = parseSpreadsheetMLRecordsOnly(fullText);
        } else {
          const workbook = XLSX.read(buffer, { type: 'array' });
          json = parseWorkbookToRecords(workbook);
          if (!json || json.length === 0) {
            const sheetName = workbook.SheetNames[0];
            json = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
          }
        }

        if (!json || json.length === 0) {
          showToast('ملف الأسطول فارغ أو لم يتم التعرف على صفوف البيانات.', 'error');
          Stethoscope.log('فشل قراءة ملف الأسطول: صفوف فارغة', 'error');
          return;
        }

        processFleetData(json, file.name);
      } catch (err) {
        console.error('Error reading fleet file:', err);
        Stethoscope.log(`خطأ أثناء قراءة ملف الأسطول: ${err.message}`, 'error');
        showToast('خطأ أثناء قراءة ملف الأسطول: ' + err.message + ' <button onclick="toggleStethoscopeModal()" style="background:rgba(255,255,255,0.2); border:1px solid rgba(255,255,255,0.4); color:#fff; border-radius:6px; padding:2px 8px; cursor:pointer; font-weight:bold; margin-right:6px;">فتح سماعة الطبيب 🩺</button>', 'error', 10000);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  }

  function normalizeFleetArabic(str) {
    if (!str) return '';
    return String(str)
      .trim()
      .toLowerCase()
      .replace(/[\u064B-\u065F]/g, '') // Remove tashkeel/diacritics
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و') // مهم: مؤجرة حتى تطابق «موجر»
      .replace(/ئ/g, 'ي')
      .replace(/[\s\-_]+/g, ' ');
  }

  // توحيد الحالة إلى قياسية — متاحة قبل مؤجرة، والغير معروف/«نشط» لا يُحتسب متاحاً
  function canonicalDailyStatus(raw) {
    if (raw === undefined || raw === null) return null;
    const sRaw = String(raw).trim();
    if (!sRaw || sRaw === '-' || sRaw.toLowerCase() === 'غير محدد') return null;
    const s = normalizeFleetArabic(sRaw);
    if (s.includes('مباع') || s.includes('sold')) return 'مباعة';
    if (s.includes('معروض') || s.includes('للبيع') || s.includes('for sale')) return 'معروضة للبيع';
    if (s.includes('هلاك') || s.includes('تالف') || s.includes('شطب') || s.includes('تشليح') || s.includes('سكراب') || s.includes('scrap') || s.includes('total loss') || s.includes('write off') || s.includes('damaged')) return 'هلاك كلي';
    if (s.includes('مسروق') || s.includes('سرق') || s.includes('stolen')) return 'مسروقة';
    if (s.includes('متاح') || s.includes('متوفر') || s.includes('جاهز') || s.includes('شاغر') || s.includes('avail')) return 'متاحة للإيجار';
    if (s.includes('موجر') || s.includes('ماجور') || (s.includes('ايجار') && !s.includes('متاح') && !s.includes('متوفر')) || s.includes('rent')) return 'مؤجرة';
    if (s.includes('صيان') || s.includes('ورشه') || s.includes('maint') || s.includes('repair')) return 'تحت الصيانة';
    if (s.includes('حجز') || s.includes('محجوز') || s.includes('reserv') || s.includes('book')) return 'حجز';
    if (s.includes('محول') || s.includes('غير مستلم') || s.includes('نقل') || s.includes('تحويل') || s.includes('transit') || s.includes('transfer')) return 'محولة غير مستلمة';
    if (s.includes('خدم') || s.includes('service')) return 'خدمة';
    if (s.includes('نشط') || s.includes('active')) return 'نشطة (غير محددة)';
    if (s.includes('مفقود') || s.includes('lost')) return 'مفقودة';
    return 'أخرى';
  }

  // ====== حالات الانتهاء (فحص/رخصة/تأمين/تشغيل) — غير مسجل تُحتسب احتياجاً ======
  const AR_MONTHS_JS = { 'يناير':1,'فبراير':2,'مارس':3,'ابريل':4,'أبريل':4,'مايو':5,'يونيو':6,'يوليو':7,'اغسطس':8,'أغسطس':8,'سبتمبر':9,'اكتوبر':10,'أكتوبر':10,'نوفمبر':11,'ديسمبر':12,'jan':1,'feb':2,'mar':3,'apr':4,'may':5,'jun':6,'jul':7,'aug':8,'sep':9,'oct':10,'nov':11,'dec':12 };
  function parseExpiryDateJS(v) {
    if (v === undefined || v === null) return null;
    if (v instanceof Date && !isNaN(v.getTime())) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
    if (typeof v === 'number' && v > 30000 && v < 70000) { const d = new Date(Date.UTC(1899,11,30) + v*86400000); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
    const raw = String(v).trim();
    if (!raw || raw === '-' || raw.toLowerCase() === 'nan') return null;
    if (/^\d{4,6}(\.\d+)?$/.test(raw)) { const n = parseFloat(raw); if (n > 30000 && n < 70000) { const d = new Date(Date.UTC(1899,11,30) + n*86400000); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); } }
    let m = raw.match(/(\d{1,2})\s+([^\d\s]+)\s+(\d{4})/);
    if (m) { const mon = AR_MONTHS_JS[m[2].trim().toLowerCase()] || AR_MONTHS_JS[normalizeFleetArabic(m[2]).trim()]; if (mon) return new Date(parseInt(m[3]), mon-1, parseInt(m[1])); }
    const nums = raw.match(/\d{1,4}/g);
    if (nums && nums.length >= 3) {
      const a=parseInt(nums[0]), b=parseInt(nums[1]), c=parseInt(nums[2]);
      if (a > 31 && c <= 12) return new Date(a, c-1, b);
      if (a <= 31 && b <= 12 && c > 31) return new Date(c, b-1, a);
      if (a <= 12 && b <= 31 && c > 31) return new Date(c, a-1, b);
    }
    const d = new Date(raw.replace(/\//g,'-'));
    return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function expiryStatusJS(v, hasData) {
    if (!hasData) return { status: 'لا بيانات', days: null, needs: false, date: null };
    if (v === undefined || v === null || String(v).trim() === '' || String(v).trim() === '-') return { status: 'غير مسجل', days: null, needs: true, date: null };
    const d = parseExpiryDateJS(v);
    if (!d) return { status: 'غير مسجل', days: null, needs: true, date: null };
    const today = new Date(); today.setHours(0,0,0,0);
    const diff = Math.round((d - today) / 86400000);
    if (diff < 0) return { status: 'منتهي', days: diff, needs: true, date: d };
    if (diff <= 30) return { status: 'قريب', days: diff, needs: true, date: d };
    return { status: 'ساري', days: diff, needs: false, date: d };
  }
  function expiryBadgeJS(st) {
    if (st.status === 'منتهي') return '<span class="status-badge" style="background:#fee2e2;color:#b91c1c;font-weight:800;">🔴 منتهي</span>';
    if (st.status === 'غير مسجل') return '<span class="status-badge" style="background:#f1f5f9;color:#475569;font-weight:800;">⚪ غير مسجل</span>';
    if (st.status === 'قريب') return '<span class="status-badge" style="background:#fef3c7;color:#b45309;font-weight:800;">🟠 قريب (' + st.days + ' يوم)</span>';
    if (st.status === 'ساري') return '<span class="status-badge" style="background:#dcfce7;color:#15803d;font-weight:800;">🟢 ساري</span>';
    return '<span class="status-badge" style="background:#f8fafc;color:#94a3b8;">— لا بيانات</span>';
  }
  function fmtExpiryDateJS(d) { if (!d) return '—'; return d.toLocaleDateString('en-GB'); }

  function parseFleetDate(v) {
    if (v === undefined || v === null) return '';
    if (typeof parseExpiryDateJS === 'function') {
      const d = parseExpiryDateJS(v);
      if (d && !isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
    }
    if (typeof v === 'number' && v > 30000 && v < 70000) {
      const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    const s = String(v).trim();
    if (!s || s === '-' || s.toLowerCase() === 'nan') return '';
    return s;
  }


  // ⚠️ دالة قديمة للتوافق فقط — تقريرا الجاهزية وحركة التشغيل لا يستخدمانها:
  // كل الفروع داخلة بما فيها فرع 0 والإدارة الرئيسية.
  function isExcludedBranch(branch) {
    const s = String(branch || '').trim();
    if (!s) return false;
    if (s === '0' || s === '0.0' || s === '00' || s === '000') return true;
    const num = parseFloat(s);
    if (!isNaN(num) && num === 0 && /^[0-9.\s]+$/.test(s)) return true;
    const norm = normalizeFleetArabic(s);
    if (
      norm === 'الاداره الرئيسيه' ||
      norm === 'الاداره' ||
      norm === 'اداره رئيسيه' ||
      norm.includes('الاداره الرئيسيه') ||
      norm === 'main administration' ||
      norm === 'head office' ||
      norm === 'head branch'
    ) return true;
    return false;
  }

  function filterExcludedBranchesFromFleet(fleetArr) {
    return (fleetArr || []).filter(c => !isExcludedBranch(c.branch || c['الفرع التابع له'] || c['الفرع'] || ''));
  }

  function findCarStatusInRow(row) {
    if (!row || typeof row !== 'object') return null;
    const preferredExact = [
      'حالة السيارة', 'حالة المركبة', 'حالة الاسطول', 'حالة الأسطول',
      'حالة التشغيل', 'وضع السيارة', 'وضع المركبة', 'حالة الحركة',
      'الحالة', 'حالة', 'status', 'car status', 'vehicle status', 'fleet status'
    ];
    for (let pk of preferredExact) {
      for (let k of Object.keys(row)) {
        if (k.trim().toLowerCase() === pk.toLowerCase()) {
          const v = row[k];
          if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
        }
      }
    }
    for (let k of Object.keys(row)) {
      const normKey = normalizeFleetArabic(k);
      if (/حاله.*(سيار|مركب|اسطول|تشغيل|حرك)|وضع|status|state/.test(normKey)) {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
      }
    }
    for (let k of Object.keys(row)) {
      const normKey = normalizeFleetArabic(k);
      if (normKey === 'حاله' || normKey === 'الحاله') {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
      }
    }

    // Smart Fallback: Infer car operational status from transaction action or statement
    const act = normalizeFleetArabic(row['نوع الحركة'] || row['الحركة'] || '');
    const note = normalizeFleetArabic(row['البــيـان'] || row['البيان'] || '');
    const combined = `${act} ${note}`;
    if (combined.includes('تمديد') || combined.includes('فتح عقد') || combined.includes('عقد جديد') || combined.includes('تاجير') || combined.includes('موجر')) {
      return 'مؤجرة';
    }
    if (combined.includes('اغلاق') || combined.includes('تصفيه') || combined.includes('استرجاع') || combined.includes('استلام')) {
      return 'متاحة للإيجار';
    }
    if (combined.includes('صيان') || combined.includes('ورشه') || combined.includes('اصلاح')) {
      return 'تحت الصيانة';
    }
    if (combined.includes('حجز')) {
      return 'حجز';
    }

    return null;
  }

  function inspectRowForVehicleStatus(row) {
    // 1. Global inspection across ALL cell values in the row — الاستبعاد فقط مباعة / معروضة للبيع / هلاك كلي
    const allValues = Object.values(row).map(v => normalizeFleetArabic(v)).join(' ');

    const isSold = allValues.includes('مباع') || 
                   allValues.includes('تم البيع') || 
                   allValues.includes('sold') || 
                   (allValues.includes('بيع') && !allValues.includes('ايجار') && !allValues.includes('تاجير'));

    const isForSale = allValues.includes('معروض') || 
                      allValues.includes('للبيع') || 
                      allValues.includes('for sale');

    const isTotalLoss = allValues.includes('هلاك') || 
                        allValues.includes('تالف') || 
                        allValues.includes('شطب') || 
                        allValues.includes('تشليح') || 
                        allValues.includes('سكراب') || 
                        allValues.includes('scrap') || 
                        allValues.includes('total loss') || 
                        allValues.includes('write off') ||
                        allValues.includes('damaged');

    if (isSold || isForSale || isTotalLoss) {
      let reason = 'مباعة';
      if (isForSale) reason = 'معروضة للبيع';
      else if (isTotalLoss) reason = 'هلاك كلي';
      return { allowed: false, isPurgeTarget: true, reason: reason };
    }

    // 2. Specific Status Column inspection
    const statusColVal = findCarStatusInRow(row);
    if (statusColVal) {
      const s = normalizeFleetArabic(statusColVal);

      // Blacklist check on status column
      if (s.includes('مباع') || s.includes('sold') || (s.includes('بيع') && !s.includes('ايجار') && !s.includes('تاجير'))) {
        return { allowed: false, isPurgeTarget: true, reason: 'مباعة' };
      }
      if (s.includes('معروض') || s.includes('للبيع') || s.includes('for sale')) {
        return { allowed: false, isPurgeTarget: true, reason: 'معروضة للبيع' };
      }
      if (s.includes('هلاك') || s.includes('تالف') || s.includes('شطب') || s.includes('تشليح') || s.includes('سكراب') || s.includes('scrap') || s.includes('loss')) {
        return { allowed: false, isPurgeTarget: true, reason: 'هلاك كلي' };
      }
      if (s.includes('مسروق') || s.includes('سرق') || s.includes('stolen')) {
        return { allowed: false, isPurgeTarget: true, reason: 'مسروقة' };
      }
      if (s.includes('مفقود') || s.includes('lost')) {
        return { allowed: false, isPurgeTarget: true, reason: 'مفقودة' };
      }

      // Approved whitelist statuses — متاحة للإيجار قبل مؤجرة (لأن "متاحة للإيجار" تحتوي كلمة "ايجار")
      if (s.includes('متاح') || s.includes('متوفر') || s.includes('جاهز') || s.includes('شاغر') || s.includes('avail')) {
        return { allowed: true, canonical: 'متاحة للإيجار' };
      }
      if (s.includes('موجر') || s.includes('ماجور') || (s.includes('ايجار') && !s.includes('متاح') && !s.includes('متوفر')) || s.includes('rent')) {
        return { allowed: true, canonical: 'مؤجرة' };
      }
      if (s.includes('صيان') || s.includes('ورشه') || s.includes('maint') || s.includes('repair')) {
        return { allowed: true, canonical: 'تحت الصيانة' };
      }
      if (s.includes('حجز') || s.includes('محجوز') || s.includes('reserv') || s.includes('book')) {
        return { allowed: true, canonical: 'حجز' };
      }
      if (s.includes('محول') || s.includes('غير مستلم') || s.includes('نقل') || s.includes('تحويل') || s.includes('transit') || s.includes('transfer')) {
        return { allowed: true, canonical: 'محولة غير مستلمة' };
      }
      if (s.includes('خدم') || s.includes('service')) {
        return { allowed: true, canonical: 'خدمة' };
      }
      if (s.includes('نشط') || s.includes('active')) {
        return { allowed: true, canonical: 'نشطة (غير محددة)' };
      }

      // أي حالة أخرى غير معروفة: تُحفظ كما هي ولا تُحتسب متاحة/مؤجرة
      return { allowed: true, canonical: statusColVal.trim() };
    }

    // 3. Whitelist check across all values if no explicit status column exists — متاحة قبل مؤجرة
    if (allValues.includes('متاح') || allValues.includes('متوفر') || allValues.includes('جاهز') || allValues.includes('شاغر') || allValues.includes('avail')) {
      return { allowed: true, canonical: 'متاحة للإيجار' };
    }
    if (allValues.includes('موجر') || allValues.includes('ماجور') || (allValues.includes('ايجار') && !allValues.includes('متاح') && !allValues.includes('متوفر')) || allValues.includes('rent')) {
      return { allowed: true, canonical: 'مؤجرة' };
    }
    if (allValues.includes('صيان') || allValues.includes('ورشه') || allValues.includes('maint')) {
      return { allowed: true, canonical: 'تحت الصيانة' };
    }
    if (allValues.includes('حجز') || allValues.includes('محجوز') || allValues.includes('reserv')) {
      return { allowed: true, canonical: 'حجز' };
    }
    if (allValues.includes('محول') || allValues.includes('غير مستلم') || allValues.includes('transit')) {
      return { allowed: true, canonical: 'محولة غير مستلمة' };
    }
    if (allValues.includes('خدم') || allValues.includes('service')) {
      return { allowed: true, canonical: 'خدمة' };
    }
    if (allValues.includes('مسروق') || allValues.includes('سرق') || allValues.includes('stolen')) {
      return { allowed: true, canonical: 'مسروقة' };
    }
    if (allValues.includes('مفقود') || allValues.includes('2017')) {
      return { allowed: true, canonical: 'مفقودة من عام 2017' };
    }

    // الغير معروف أو «نشط» لا يُفترض متاحاً — يُعاد «نشطة (غير محددة)» ولا يُحتسب متاح/مؤجر
    return { allowed: true, canonical: 'نشطة (غير محددة)', isDefault: true };
  }

  function processFleetData(rawJson, sourceName) {
    if (!rawJson || rawJson.length === 0) {
      showToast('الملف المرفوع فارغ أو لا يحتوي على بيانات صالحة.', 'error');
      if (typeof Stethoscope !== 'undefined') Stethoscope.log('فشل رفع الأسطول: الملف فارغ', 'error');
      return;
    }
    let dataRows = rawJson;
    const _hdrs = Object.keys(rawJson[0] || {});

    // Guard: reject daily operations sheet only if NO car plates exist at all
    const allHeaderText = _hdrs.map(k => normalizeFleetArabic(k)).join(' | ');
    if (/قبض|صرف|رقم السند/.test(allHeaderText) && !/لوح|plate|مركب|سيار|الاسطول|الأسطول|سعر|ايجار/.test(allHeaderText)) {
      showToast('هذا شيت عمليات يومي وليس شيت أسطول. ارفع ملف الأسطول (لوحة + إيجار يومي).', 'error');
      if (typeof Stethoscope !== 'undefined') Stethoscope.log('تنبيه: محاولة رفع شيت عمليات في نافذة الأسطول', 'warn');
      return;
    }

    const _findHdr = (res, excludes) => {
      for (const h of _hdrs) {
        const nh = normalizeFleetArabic(h);
        if ((excludes || []).some(x => nh.includes(x))) continue;
        if (res.test(nh)) return h;
      }
      return null;
    };

    // 1. Comprehensive Plate column detection
    let colPlate = _findHdr(/لوح|plate|رقم السياره|رقم المركبه|كود السياره|كود المركبه|المركبه|السياره|شاسيه|هيكل|car.*(no|id|code)|vehicle/i, ['حاله', 'حالة', 'وضع', 'سعر', 'ايجار', 'نوع']);

    // Fallback Plate Detection: Scan first 10 rows to find which column holds plate values
    if (!colPlate) {
      for (const h of _hdrs) {
        let matchCount = 0;
        for (let r = 0; r < Math.min(10, dataRows.length); r++) {
          const val = String(dataRows[r][h] || '').trim();
          if (val && /[A-Z\u0621-\u064A]{1,4}\s*\d{1,4}|\d{1,4}\s*[A-Z\u0621-\u064A]{1,4}|\d{2,5}/i.test(val)) {
            matchCount++;
          }
        }
        if (matchCount >= 3) {
          colPlate = h;
          break;
        }
      }
    }

    const colFahs = _findHdr(/فحص|فاحص/, ['حاله']);
    const colRukha = _findHdr(/رخصه|استماره/, ['حاله']);
    const colTaamin = _findHdr(/تامین|تأمين/, ['حاله']);
    const colDailyRate = _findHdr(/يومي|يوم|daily/, ['شهر', 'شهري', 'سنو', 'سنه', 'شراء', 'بيع', 'دفتر', 'تأمين', 'تامين', 'عداد', 'شاسيه', 'تكلف', 'اجمالي', 'مجموع']);
    const colMonthlyRate = _findHdr(/شهري|شهر|monthly/, ['يومي', 'يوم', 'سنو', 'سنه', 'شراء', 'بيع', 'دفتر', 'عداد']);
    const colGenericRate = !colDailyRate ? _findHdr(/ايجار|إيجار|اجار|سعر|rate|rent|price/, ['شهر', 'شهري', 'سنو', 'سنه', 'شراء', 'بيع', 'دفتر', 'تأمين', 'تامين', 'عداد', 'شاسيه', 'تكلف', 'اجمالي', 'مجموع']) : null;
    const colTash = _hdrs.find(h => { const nh = normalizeFleetArabic(h); return nh.includes('بطاقه') && nh.includes('تشغيل'); }) || _hdrs.find(h => ['تشغيل','بطاقه تشغيل','انتهاء التشغيل','تاريخ التشغيل'].includes(String(h).trim())) || null;
    const colBrand = _findHdr(/طراز|ماركه|brand|make/i, []) || _hdrs.find(h => String(h).trim() === 'الطراز') || null;
    const colType = _findHdr(/نوع.*سيار|النوع|car.*type/i, ['حركه', 'حركة']) || _hdrs.find(h => String(h).trim() === 'النوع') || null;
    const colYearModel = _findHdr(/موديل|سنه.*صنع|model|year/i, []) || _hdrs.find(h => String(h).trim() === 'الموديل') || null;
    const colIdleDays = _hdrs.find(h => String(h).trim() === 'عدد الإيام' || String(h).trim() === 'عدد الايام') || _findHdr(/عدد.*ايام|ايام.*ركود/, []);
    const colLastMove = _hdrs.find(h => normalizeFleetArabic(h).includes('اخر حركه') || normalizeFleetArabic(h).includes('آخر حركة')) || null;
    window.__fleetExpiryHas = { fahs: !!colFahs, rukha: !!colRukha, taamin: !!colTaamin, tashghil: !!colTash, idle: !!(colIdleDays || colLastMove) };

    const parsed = [];
    const purgedPlates = new Set();
    const purgedDetails = { sold: 0, forSale: 0, totalLoss: 0, other: 0 };
    const acceptedBreakdown = {};

    dataRows.forEach(row => {
      let plate = '';
      if (colPlate && row[colPlate] !== undefined && row[colPlate] !== null && String(row[colPlate]).trim() !== '') {
        plate = String(row[colPlate]).trim();
      }

      let dailyRate = 0;
      if (colDailyRate && row[colDailyRate] !== undefined && row[colDailyRate] !== null && String(row[colDailyRate]).trim() !== '') {
        const n = parseFloat(String(row[colDailyRate]).replace(/[^\d.-]/g, ''));
        if (!isNaN(n) && n > 0) dailyRate = n;
      }
      if ((!dailyRate || dailyRate <= 0) && colGenericRate && row[colGenericRate] !== undefined && row[colGenericRate] !== null && String(row[colGenericRate]).trim() !== '') {
        const n = parseFloat(String(row[colGenericRate]).replace(/[^\d.-]/g, ''));
        if (!isNaN(n) && n > 0) dailyRate = n;
      }
      if ((!dailyRate || dailyRate <= 0) && colMonthlyRate && row[colMonthlyRate] !== undefined && row[colMonthlyRate] !== null && String(row[colMonthlyRate]).trim() !== '') {
        const n = parseFloat(String(row[colMonthlyRate]).replace(/[^\d.-]/g, ''));
        if (!isNaN(n) && n > 0) dailyRate = Math.round(n / 30);
      }
      if (dailyRate > 500) {
        dailyRate = Math.round(dailyRate / 30);
      }
      if (!dailyRate || dailyRate <= 0) {
        dailyRate = 120;
      }

      let model = 'سيارة';
      let year = '';
      let category = 'اقتصادي';
      let branch = 'الفرع الرئيسي';
      let fleetStatus = 'متاحة للإيجار';
      let fahsExpiry = '';
      let rukhaExpiry = '';
      let taaminExpiry = '';
      let tashExpiry = '';
      let idleDays = '';
      let lastMoveDate = '';

      if (colFahs && row[colFahs] !== undefined && row[colFahs] !== null) fahsExpiry = parseFleetDate(row[colFahs]);
      if (colRukha && row[colRukha] !== undefined && row[colRukha] !== null) rukhaExpiry = parseFleetDate(row[colRukha]);
      if (colTaamin && row[colTaamin] !== undefined && row[colTaamin] !== null) taaminExpiry = parseFleetDate(row[colTaamin]);
      if (colTash && row[colTash] !== undefined && row[colTash] !== null) tashExpiry = parseFleetDate(row[colTash]);
      if (colIdleDays && row[colIdleDays] !== undefined && row[colIdleDays] !== null) idleDays = String(row[colIdleDays]).trim();
      if (colLastMove && row[colLastMove] !== undefined && row[colLastMove] !== null) lastMoveDate = parseFleetDate(row[colLastMove]);

      for (const [key, val] of Object.entries(row)) {
        if (val === undefined || val === null) continue;
        const vStr = String(val).trim();
        if (!vStr) continue;

        if (!plate && !colPlate && /رقم.*(لوحة|لوحه|سيار|مركب)|لوحة|لوحه|plate/i.test(key) && !/حالة|حاله|سعر|ايجار/i.test(key)) {
          plate = vStr;
        } else if (/حالة.*(سيار|مركب|أسطول|اسطول)|حالة|حاله|وضع.*(سيار|مركب)|status|state/i.test(key)) {
          fleetStatus = vStr;
        } else if (colBrand && key === colBrand) {
          model = vStr;
        } else if (colType && key === colType) {
          category = vStr;
        } else if (colYearModel && key === colYearModel) {
          year = vStr;
        } else if (!colBrand && /طراز|ماركة|ماركه|موديل|model|brand|make/i.test(key) && model === 'سيارة') {
          model = vStr;
        } else if (!colYearModel && /سنة.*صنع|عام|سنه|year/i.test(key) && !year) {
          year = vStr;
        } else if (!colType && /فئة|الفئة|نوع.*سيار|category|class|segment/i.test(key)) {
          category = vStr;
        } else if (/فرع|الفرع|branch/i.test(key)) {
          branch = vStr;
        }
      }

      if (!plate) return;
      const normPlate = normalizePlate(plate);
      if (!normPlate || normPlate.length < 2) return;

      const normStatus = normalizeFleetArabic(fleetStatus);
      if (/مباع|مبيوع|بيع.*نهائي|خروج.*نهائي/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.sold++;
        return;
      }
      if (/معروض.*للبيع|تحت.*البيع/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.forSale++;
        return;
      }
      if (/هلاك.*كلي|تالف|شطب|تالف.*كلي|حادث.*كلي|سكراب|ملغى/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.totalLoss++;
        return;
      }
      if (/مسروق|مفقود|حجز.*مرور|مصادره/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.other++;
        return;
      }

      const stClean = fleetStatus.trim() || 'متاحة للإيجار';
      acceptedBreakdown[stClean] = (acceptedBreakdown[stClean] || 0) + 1;

      parsed.push({
        plate: plate,
        model: model,
        year: year,
        category: category,
        dailyRate: dailyRate,
        branch: branch,
        fleetStatus: fleetStatus || 'متاحة للإيجار',
        idleDays: idleDays,
        lastMoveDate: lastMoveDate,
        expiry: {
          fahs: fahsExpiry,
          rukha: rukhaExpiry,
          taamin: taaminExpiry,
          tashghil: tashExpiry
        }
      });
    });

    const seenPlates = new Set();
    const uniqueFleet = [];
    parsed.forEach(car => {
      const np = normalizePlate(car.plate);
      if (purgedPlates.has(np)) return;
      if (!seenPlates.has(np)) {
        seenPlates.add(np);
        uniqueFleet.push(car);
      }
    });

    const totalPurgedCount = purgedDetails.sold + purgedDetails.forSale + purgedDetails.totalLoss + purgedDetails.other;

    if (uniqueFleet.length === 0) {
      showToast('لم يتم العثور على سيارات صالحة للأسطول داخل الملف.', 'error');
      if (typeof Stethoscope !== 'undefined') Stethoscope.log('فشل اعتماد الأسطول: 0 سيارة مقبولة', 'error');
      return;
    }

    window.companyFleet = uniqueFleet;
    try {
      const FLEET_RULE_VERSION = 'v5-expiry';
      saveFleetToIndexedDB(uniqueFleet);
      localStorage.setItem('fa_fleet_rule_version', FLEET_RULE_VERSION);
      localStorage.setItem('fa_fleet_expiry_has', JSON.stringify(window.__fleetExpiryHas || { fahs:false, rukha:false, taamin:false, tashghil:false }));
      localStorage.setItem('fa_fleet_filter_stats', JSON.stringify({
        acceptedTotal: uniqueFleet.length,
        purgedTotal: totalPurgedCount,
        purgedDetails: purgedDetails,
        acceptedBreakdown: acceptedBreakdown,
        updatedAt: new Date().toISOString()
      }));
    } catch (e) {
      console.warn('LocalStorage save fleet error:', e);
    }

    updateFleetBadges();

    let toastMsg = `تم بنجاح اعتماد ${uniqueFleet.length.toLocaleString('en-US')} سيارة أسطول مسجلة بالأسعار اليومية.`;
    if (totalPurgedCount > 0) {
      toastMsg += ` (تم استبعاد ${totalPurgedCount.toLocaleString('en-US')} سيارة مباعة/هلاك كلي)`;
    }
    showToast(toastMsg, 'success', 9000);
    if (typeof Stethoscope !== 'undefined') Stethoscope.log(`تم اعتماد أسطول الشركة: ${uniqueFleet.length.toLocaleString('en-US')} سيارة بنجاح`, 'success');

    syncFleetExpiryNotifications();
    renderFleetView();
    if (typeof runOpportunityCalculation === 'function') {
      runOpportunityCalculation();
    }
    if (typeof applyGlobalFilters === 'function' && typeof masterOriginalData !== 'undefined' && masterOriginalData.length > 0) {
      applyGlobalFilters();
    } else if (typeof updateAIExecutiveBriefing === 'function') {
      updateAIExecutiveBriefing(currentFilteredData || [], {}, 0, 0, 0, 0);
    }
  }

  function purgeSoldAndTotalLossCarsSilently() {
    if (!window.companyFleet || !Array.isArray(window.companyFleet)) return;
    const initialCount = window.companyFleet.length;
    window.companyFleet = window.companyFleet.filter(car => {
      const text = normalizeFleetArabic(`${car.plate} ${car.model} ${car.category} ${car.branch} ${car.fleetStatus || ''}`);
      if (
        text.includes('مباع') || text.includes('sold') ||
        text.includes('مسروق') || text.includes('سرق') || text.includes('stolen') ||
        text.includes('معروض') || text.includes('للبيع') ||
        text.includes('هلاك') || text.includes('تالف') || text.includes('شطب') || text.includes('تشليح') || text.includes('سكراب') || text.includes('scrap')
      ) {
        return false;
      }
      return true;
    });
    if (window.companyFleet.length !== initialCount) {
      saveFleetToIndexedDB(window.companyFleet);
      updateFleetBadges();
    }
  }

  function purgeSoldAndTotalLossCars() {
    if (!window.companyFleet || window.companyFleet.length === 0) {
      showToast('لا توجد بيانات أسطول مسجلة حالياً.', 'info');
      return;
    }
    const initialCount = window.companyFleet.length;
    window.companyFleet = window.companyFleet.filter(car => {
      const text = normalizeFleetArabic(`${car.plate} ${car.model} ${car.category} ${car.branch} ${car.fleetStatus || ''}`);
      if (
        text.includes('مباع') || text.includes('sold') ||
        text.includes('مسروق') || text.includes('سرق') || text.includes('stolen') ||
        text.includes('معروض') || text.includes('للبيع') ||
        text.includes('هلاك') || text.includes('تالف') || text.includes('شطب') || text.includes('تشليح') || text.includes('سكراب') || text.includes('scrap')
      ) {
        return false;
      }
      return true;
    });

    const purged = initialCount - window.companyFleet.length;
    try {
      saveFleetToIndexedDB(window.companyFleet);
    } catch (e) {}

    updateFleetBadges();
    renderFleetView();
    if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();

    if (purged > 0) {
      showToast(`تم بنجاح تنظيف المنصة وحذف ${purged.toLocaleString('en-US')} سيارة مباعة / مسروقة / هلاك كلي / معروضة للبيع فوراً!`, 'success', 8500);
    } else {
      showToast(`تم فحص الأسطول (${window.companyFleet.length.toLocaleString('en-US')} سيارة): جميع السيارات مقبولة وتشغيلية ولا توجد سيارات مستبعدة.`, 'info', 7000);
    }
  }

  function inferExpiryHasFromFleet(arr) {
    // أسطول محفوظ قديماً بدون راية: نستنتج من وجود أي قيمة تاريخ في أي سيارة
    const has = { fahs:false, rukha:false, taamin:false, tashghil:false };
    (arr||[]).forEach(c => { const e = c.expiry || {}; if (e.fahs) has.fahs = true; if (e.rukha) has.rukha = true; if (e.taamin) has.taamin = true; if (e.tashghil) has.tashghil = true; });
    return has;
  }
  function sanitizeFleetDailyRates(fleetList) {
    if (!fleetList || !Array.isArray(fleetList)) return fleetList;
    let modified = false;
    fleetList.forEach(c => {
      let r = parseFloat(c.dailyRate);
      if (!isNaN(r) && r > 500) {
        c.dailyRate = Math.round(r / 30);
        modified = true;
      } else if (isNaN(r) || r <= 0) {
        c.dailyRate = 120;
        modified = true;
      }
    });
    if (modified) {
      saveFleetToIndexedDB(fleetList);
    }
    return fleetList;
  }

  // ===================== INDEXEDDB FLEET PERSISTENCE & EXPIRY ALERTS =====================
  function openFleetDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
      const req = indexedDB.open('fa_fleet_db', 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('fleet_kv')) db.createObjectStore('fleet_kv');
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function saveFleetToIndexedDB(fleetList) {
    if (!Array.isArray(fleetList)) return false;
    let db;
    try {
      db = await openFleetDB();
      await new Promise((resolve, reject) => {
        let tx;
        try { tx = db.transaction('fleet_kv', 'readwrite', { durability: 'strict' }); }
        catch (e) {
          if (!(e instanceof TypeError)) throw e;
          tx = db.transaction('fleet_kv', 'readwrite');
        }
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || new Error('Fleet write aborted'));
        tx.onerror = () => reject(tx.error || new Error('Fleet write failed'));
        tx.objectStore('fleet_kv').put(fleetList, 'company_fleet');
      });
      // IndexedDB is authoritative; update the older mirror only after commit.
      try { localStorage.setItem('fa_company_fleet', JSON.stringify(fleetList)); }
      catch (e) { try { localStorage.removeItem('fa_company_fleet'); } catch (_) {} }
      return true;
    } catch (e) {
      try { localStorage.setItem('fa_company_fleet', JSON.stringify(fleetList)); return true; }
      catch (_) { return false; }
    } finally { if (db) db.close(); }
  }

  async function loadFleetFromIndexedDB() {
    try {
      const db = await openFleetDB();
      return await new Promise((resolve) => {
        const tx = db.transaction('fleet_kv', 'readonly');
        const req = tx.objectStore('fleet_kv').get('company_fleet');
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : null);
        req.onerror = () => resolve(null);
      });
    } catch (e) {
      return null;
    }
  }

  async function clearFleetFromIndexedDB() {
    try {
      const db = await openFleetDB();
      const tx = db.transaction('fleet_kv', 'readwrite');
      tx.objectStore('fleet_kv').delete('company_fleet');
    } catch (e) {}
    clearFleetFromIndexedDB();
  }

  function syncFleetExpiryNotifications() {
    try {
      if (typeof systemNotifications === 'undefined' || !Array.isArray(window.companyFleet) || window.companyFleet.length === 0) return;
      const hasObj = window.__fleetExpiryHas || {};
      if (!hasObj.fahs && !hasObj.rukha && !hasObj.taamin && !hasObj.tashghil) return;
      let expiredCount = 0;
      let soonCount = 0;
      window.companyFleet.forEach(c => {
        const exp = c.expiry || {};
        const checks = [
          hasObj.fahs ? expiryStatusJS(exp.fahs, true) : null,
          hasObj.rukha ? expiryStatusJS(exp.rukha, true) : null,
          hasObj.taamin ? expiryStatusJS(exp.taamin, true) : null,
          hasObj.tashghil ? expiryStatusJS(exp.tashghil, true) : null
        ].filter(Boolean);
        if (checks.some(s => s.status === 'منتهي')) expiredCount++;
        else if (checks.some(s => s.status === 'قريب')) soonCount++;
      });
      systemNotifications = systemNotifications.filter(n => n.id !== 'notif_fleet_expiry');
      if (expiredCount > 0 || soonCount > 0) {
        systemNotifications.unshift({
          id: 'notif_fleet_expiry',
          title: 'تنبيه وثائق أسطول السيارات',
          message: `يوجد ${expiredCount} سيارة بوثائق منتهية و ${soonCount} سيارة قريبة الانتهاء (فحص/رخصة/تأمين).`,
          time: 'تحديث تلقائي',
          type: expiredCount > 0 ? 'warning' : 'info',
          icon: 'fa-solid fa-car-burst',
          read: false,
          actionName: 'مراجعة الأسطول',
          actionFn: "switchSection('fleet'); closeNotificationsPanel();"
        });
      }
      if (typeof renderNotificationsUI === 'function') renderNotificationsUI();
    } catch (e) {}
  }

  function initCompanyFleet() {
    try {
      const saved = localStorage.getItem('fa_company_fleet');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          window.companyFleet = sanitizeFleetDailyRates(parsed);
          try { window.__fleetExpiryHas = JSON.parse(localStorage.getItem('fa_fleet_expiry_has') || 'null') || inferExpiryHasFromFleet(parsed); } catch(e) { window.__fleetExpiryHas = inferExpiryHasFromFleet(parsed); }
          purgeSoldAndTotalLossCarsSilently();
          updateFleetBadges();
          syncFleetExpiryNotifications();
          saveFleetToIndexedDB(window.companyFleet);
          return;
        }
      }
    } catch (e) {}

    // Fallback async load from IndexedDB (for large fleets >5MB)
    window.companyFleet = [];
    updateFleetBadges();
    loadFleetFromIndexedDB().then(idbParsed => {
      if (Array.isArray(idbParsed) && idbParsed.length > 0) {
        window.companyFleet = sanitizeFleetDailyRates(idbParsed);
        try { window.__fleetExpiryHas = JSON.parse(localStorage.getItem('fa_fleet_expiry_has') || 'null') || inferExpiryHasFromFleet(idbParsed); } catch(e) { window.__fleetExpiryHas = inferExpiryHasFromFleet(idbParsed); }
        purgeSoldAndTotalLossCarsSilently();
        updateFleetBadges();
        syncFleetExpiryNotifications();
        if (typeof currentActiveTab !== 'undefined' && currentActiveTab === 'fleet') renderFleetView();
      }
    });
  }

  function updateFleetBadges() {
    const count = (window.companyFleet && window.companyFleet.length) || 0;
    const badgeSidebar = document.getElementById('badge-fleet-count');
    if (badgeSidebar) {
      if (count > 0) {
        badgeSidebar.textContent = count;
        badgeSidebar.style.display = 'inline-block';
      } else {
        badgeSidebar.style.display = 'none';
      }
    }

    const badgeActive = document.getElementById('fleet-badge-text');
    if (badgeActive) {
      badgeActive.textContent = count > 0 ? `الأسطول مفعل (${count.toLocaleString('en-US')} سيارة)` : 'لم يُرفع بعد';
    }

    const btnLabel = document.getElementById('btn-fleet-label');
    const btnFleetEl = document.getElementById('btn-upload-fleet');
    const badgeFleetEl = document.getElementById('btn-fleet-badge');
    const fleetTip = count > 0 ? `Company Fleet: ${count.toLocaleString('en-US')} vehicles / أسطول الشركة` : 'Company Fleet & Rates / أسطول السيارات والأسعار';
    if (btnLabel) {
      btnLabel.textContent = fleetTip;
      btnLabel.style.display = 'none';
    }
    if (btnFleetEl) {
      btnFleetEl.setAttribute('data-tooltip', fleetTip);
      btnFleetEl.title = fleetTip;
      if (count > 0) {
        btnFleetEl.style.background = 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)';
        btnFleetEl.style.boxShadow = '0 4px 16px rgba(2, 132, 199, 0.45)';
      } else {
        btnFleetEl.style.background = '';
        btnFleetEl.style.boxShadow = '';
      }
    }
    if (badgeFleetEl) {
      if (count > 0) {
        badgeFleetEl.textContent = count > 999 ? (count/1000).toFixed(1) + 'k' : count;
        badgeFleetEl.style.display = 'inline-flex';
      } else {
        badgeFleetEl.style.display = 'none';
      }
    }
  }

  function clearFleetData() {
    if (!window.companyFleet || window.companyFleet.length === 0) {
      showToast('لا توجد بيانات أسطول لحذفها.', 'info');
      return;
    }
    if (confirm('هل أنت متأكد من رغبتك في تفريغ بيانات أسطول الشركة وإعادة التعيين؟')) {
      window.companyFleet = [];
      try { localStorage.removeItem('fa_company_fleet'); } catch (e) {}
      updateFleetBadges();
      renderFleetView();
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      showToast('تم تفريغ أسطول الشركة بنجاح.', 'info');
    }
  }

  function downloadFleetTemplate() {
    const templateData = [
      { 'رقم اللوحة': 'ر ن ط 5199', 'الموديل': 'تويوتا يارس', 'سنة الصنع': 2024, 'فئة السيارة': 'اقتصادي', 'الإيجار اليومي': 120, 'حالة السيارة': 'مؤجرة', 'الفرع التابع له': 'فرع المطار' },
      { 'رقم اللوحة': 'ر د ن 4056', 'الموديل': 'هيونداي إلنترا', 'سنة الصنع': 2024, 'فئة السيارة': 'سيدان وسط', 'الإيجار اليومي': 140, 'حالة السيارة': 'متاحة للإيجار', 'الفرع التابع له': 'فرع العليا' },
      { 'رقم اللوحة': 'س ب ن 6910', 'الموديل': 'تويوتا كامري', 'سنة الصنع': 2025, 'فئة السيارة': 'سيدان فاخر', 'الإيجار اليومي': 190, 'حالة السيارة': 'حجز', 'الفرع التابع له': 'فرع الروضة' },
      { 'رقم اللوحة': 'ر ط ر 5039', 'الموديل': 'نيسان صني', 'سنة الصنع': 2023, 'فئة السيارة': 'اقتصادي', 'الإيجار اليومي': 110, 'حالة السيارة': 'تحت الصيانة', 'الفرع التابع له': 'فرع السليمانية' },
      { 'رقم اللوحة': 'أ ب ج 1111', 'الموديل': 'شفروليه تاهو', 'سنة الصنع': 2024, 'فئة السيارة': 'عائلي فاخر', 'الإيجار اليومي': 550, 'حالة السيارة': 'محولة غير مستلمة', 'الفرع التابع له': 'فرع الصحافة' }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Fleet_Template');
    XLSX.writeFile(wb, 'نموذج_أسطول_سيارات_الشركة_والإيجار_اليومي.xlsx');
    showToast('تم تحميل نموذج أكسل لأسطول الشركة بنجاح!', 'success');
  }

  function renderFleetView() {
    if (!window.companyFleet || window.companyFleet.length === 0) {
      initCompanyFleet();
    }

    // كل الفروع داخلة في الحساب بما فيها الفرع 0 والإدارة الرئيسية
    const fleetBase = window.companyFleet || [];
    const opsAll = window.globalData || [];
    // تقرير حركة التشغيل من «آخر يوم» فقط — الأرشيف التراكمي فيه أيام قديمة،
    // ولو بنينا الحالة من كل الأرشيف هتظهر سيارة متاحة من يوم قديم وهي مؤجرة اليوم.
    let ops = opsAll;
    let __latestDayStr = '';
    try {
      const __dated = opsAll.map(r => { try { const d = extractRowDate(r); return d ? { r, full: d.fullDate, ts: new Date(d.fullDate).getTime() } : null; } catch(e) { return null; } }).filter(Boolean);
      if (__dated.length) {
        __dated.sort((a,b) => b.ts - a.ts);
        __latestDayStr = __dated[0].full;
        ops = __dated.filter(x => x.full === __latestDayStr).map(x => x.r);
        if (!ops.length) ops = opsAll;
      }
    } catch(e) { ops = opsAll; }

    // ===== تقرير حركة التشغيل: يعتمد على الإكسل اليومي =====
    // نبني أحدث حالة صريحة لكل لوحة من اليومي (بالمفتاح الموحّد)، ونجمع التحصيل
    const plateStats = {};       // normPlate -> {collected, actions, branch}
    const dailyLatest = {};      // normPlate -> {plate, status, branch, ts}
    ops.forEach(r => {
      const pRaw = String(r['رقم اللوحة'] || '').trim();
      if (!pRaw || pRaw === '-' || pRaw.length < 2) return;
      const np = normalizePlate(pRaw);
      if (!np || np.length <= 1) return;
      if (!plateStats[np]) {
        plateStats[np] = { collected: 0, actions: 0, branch: String(r['اسم الفرع'] || r['الفرع'] || '').trim() };
      }
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      plateStats[np].collected += inVal;
      plateStats[np].actions += 1;
      // أحدث حالة صريحة (آخر تاريخ)
      const stRaw = (typeof findCarStatusInRow === 'function') ? findCarStatusInRow(r) : null;
      const canon = stRaw ? canonicalDailyStatus(stRaw) : null;
      if (canon && canon !== 'أخرى' && canon !== 'نشطة (غير محددة)') {
        let ts = 0;
        try { const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null; ts = d ? new Date(d).getTime() : 0; } catch(e) { ts = 0; }
        if (!dailyLatest[np] || ts >= (dailyLatest[np].ts || 0)) {
          dailyLatest[np] = { plate: pRaw, status: canon, branch: String(r['اسم الفرع'] || r['الفرع'] || '').trim(), ts: ts, collected: plateStats[np].collected };
        }
      }
    });
    // تحديث التحصيل في dailyLatest من plateStats
    Object.keys(dailyLatest).forEach(np => { dailyLatest[np].collected = (plateStats[np] || {}).collected || 0; });

    const dailyAvailable = Object.values(dailyLatest).filter(v => v.status === 'متاحة للإيجار').length;
    const dailyRented = Object.values(dailyLatest).filter(v => v.status === 'مؤجرة').length;
    const dailyHasStatus = dailyAvailable + dailyRented > 0 || Object.values(dailyLatest).some(v => ['تحت الصيانة','حجز','محولة غير مستلمة','خدمة'].includes(v.status));

    // سيارات اليومي غير موجودة في الأسطول تُضاف حتى يطابق العدّ اليومي
    const fleetKeys = new Set(fleetBase.map(c => normalizePlate(c.plate)));
    const medianRate = (() => { const rs = fleetBase.map(c => parseFloat(c.dailyRate) || 150).filter(x => x > 0).sort((a,b)=>a-b); return rs.length ? rs[Math.floor(rs.length/2)] : 150; })();
    const dailyOnlyCars = [];
    Object.values(dailyLatest).forEach(v => {
      const np = normalizePlate(v.plate);
      if (fleetKeys.has(np)) return;
      if (v.status === 'مباعة' || v.status === 'معروضة للبيع' || v.status === 'هلاك كلي' || v.status === 'مسروقة' || v.status === 'مفقودة') return;
      dailyOnlyCars.push({ plate: v.plate, model: '— (من اليومي)', year: '', category: '—', dailyRate: medianRate, branch: v.branch || 'عام', fleetStatus: v.status, expiry: { fahs:'', rukha:'', taamin:'', tashghil:'' } });
    });
    const fleet = [...fleetBase, ...dailyOnlyCars];

    let totalFleetCount = fleet.length;
    let targetDailyRev = 0;
    let actualCollected = 0;
    let rentedCount = 0;
    let idleCount = 0;
    let availableCount = 0;
    let lostDaily = 0;

    const merged = [];

    fleet.forEach((car, idx) => {
      const p = car.plate;
      const np = normalizePlate(p);
      const stats = plateStats[np] || { collected: 0, actions: 0, branch: car.branch };
      const collected = stats.collected || 0;
      actualCollected += collected;

      // الحالة الفعّالة: مؤجرة فقط = تشغيل، أي حالة أخرى = إهدار وتوقف
      const dailyEntry = dailyLatest[np];
      const fleetStatus = (typeof canonicalDailyStatus === 'function' && car.fleetStatus) ? (canonicalDailyStatus(car.fleetStatus) || car.fleetStatus) : (car.fleetStatus || 'أخرى');
      const effectiveStatus = dailyEntry ? dailyEntry.status : fleetStatus;
      const effectiveBranch = dailyEntry && dailyEntry.branch ? dailyEntry.branch : (car.branch || stats.branch || 'الفرع الرئيسي');
      const statusSource = dailyEntry ? 'الإكسل اليومي' : 'ملف الأسطول';

      let rate = parseFloat(car.dailyRate) || 120;
      if (rate > 500) rate = Math.round(rate / 30);
      targetDailyRev += rate;

      const isRented = (effectiveStatus === 'مؤجرة');
      const isAvailable = (effectiveStatus === 'متاحة للإيجار');
      if (isRented) {
        rentedCount++;
      } else {
        // قاعدة العمل الأساسية: أي حالة غير مؤجرة تُحتسب إهداراً وتوقفاً
        idleCount++;
        lostDaily += rate;
      }
      if (isAvailable) {
        availableCount++;
      }

      const achievementPct = rate > 0 ? (collected / rate * 100) : 0;
      const variance = collected - rate;

      let assessment = '';
      if (isAvailable) {
        assessment = '<span class="status-badge" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;"><i class="fa-solid fa-triangle-exclamation"></i> متاحة (فاقد ' + rate + ' ر.س)</span>';
      } else if (!isRented) {
        assessment = '<span class="status-badge" style="background:#f1f5f9;color:#475569;border:1px solid #e2e8f0;"><i class="fa-solid fa-car"></i> ' + (effectiveStatus || 'متوقفة') + '</span>';
      } else if (achievementPct >= 100) {
        assessment = '<span class="status-badge" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;"><i class="fa-solid fa-check-double"></i> حققت المستهدف وزيادة</span>';
      } else {
        assessment = '<span class="status-badge" style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;"><i class="fa-solid fa-clock"></i> نشطة جزئياً (' + achievementPct.toFixed(0) + '%)</span>';
      }

      const _expHas = window.__fleetExpiryHas || inferExpiryHasFromFleet(fleetBase);
      const _e = car.expiry || {};
      const fahsSt = expiryStatusJS(_e.fahs, !!_expHas.fahs);
      const rukhaSt = expiryStatusJS(_e.rukha, !!_expHas.rukha);
      const taaminSt = expiryStatusJS(_e.taamin, !!_expHas.taamin);
      const tashSt = expiryStatusJS(_e.tashghil, !!_expHas.tashghil);

      merged.push({
        idx: idx + 1,
        plate: p,
        model: car.model || 'سيارة',
        year: car.year || '',
        category: car.category || 'اقتصادي',
        branch: effectiveBranch,
        fleetBranch: car.branch || 'الفرع الرئيسي',
        fleetStatus: effectiveStatus,
        fleetFileStatus: car.fleetStatus || '',
        dailyStatus: dailyEntry ? dailyEntry.status : '',
        statusSource: statusSource,
        dailyRate: rate,
        isRented: isRented,
        isAvailable: isAvailable,
        collected: collected,
        achievementPct: achievementPct,
        variance: variance,
        assessment: assessment,
        expiry: _e,
        fahsStatus: fahsSt, rukhaStatus: rukhaSt, taaminStatus: taaminSt, tashStatus: tashSt,
        fahsNeeds: fahsSt.needs, rukhaNeeds: rukhaSt.needs, taaminNeeds: taaminSt.needs, tashNeeds: tashSt.needs,
        idleDaysFile: (car.idleDaysFile !== undefined && car.idleDaysFile !== null) ? car.idleDaysFile : null,
        lastMovement: car.lastMovement || ''
      });
    });

    cachedFleetMergedData = merged;

    // التشغيلي = مؤجرة + متاحة فقط (صيانة/خدمة خارج المقام) — نفس تعريف الفروع
    // وcar-readiness-report وdata_processor، حتى لا يعطي الإجمالي 70% بينما
    // مجموع الفروع يعطي 74% على نفس الملف. إجمالي الأسطول يبقى totalFleetCount.
    const operationalTotal = rentedCount + availableCount;
    const utilRate = operationalTotal > 0 ? (rentedCount / operationalTotal * 100) : 0;
    const realizationPct = targetDailyRev > 0 ? (actualCollected / targetDailyRev * 100) : 0;
    const lostMonthly = lostDaily * 30;

    // أكثر وأقل فرع تشغيلاً — مؤجرة vs متاحة (كل الفروع بما فيها 0 والإدارة الرئيسية)
    const branchAggTmp = {};
    merged.forEach(c => {
      const b = c.branch || 'عام';
      if (!c.isRented && !c.isAvailable) return; // يُبنى التقرير على مؤجرة/متاحة فقط
      if (!branchAggTmp[b]) branchAggTmp[b] = { operational: 0, rented: 0 };
      branchAggTmp[b].operational++;
      if (c.isRented) branchAggTmp[b].rented++;
    });
    let bestBranch = '-', bestUtil = 0, worstBranch = '-', worstUtil = 0;
    const branchEntries = Object.entries(branchAggTmp).map(([name, v]) => ({
      name, operational: v.operational, rented: v.rented, util: v.operational > 0 ? (v.rented / v.operational * 100) : 0
    })).filter(e => e.operational > 0);
    if (branchEntries.length) {
      const sorted = [...branchEntries].sort((a, b) => b.util - a.util);
      bestBranch = sorted[0].name; bestUtil = sorted[0].util;
      worstBranch = sorted[sorted.length - 1].name; worstUtil = sorted[sorted.length - 1].util;
    }
    window.__fleetMovementReport = { availableCount, operationalTotal, totalFleetCount, rentedCount, utilRate, bestBranch, bestUtil, worstBranch, worstUtil, dailyAvailable, dailyRented, dailyHasStatus, dailyOnlyCount: dailyOnlyCars.length };
    // تنبيه مطابقة اليومي (يظهر مرة عند كل تحديث للحالة)
    if (typeof showToast === 'function' && typeof window.__lastDailyWarn !== 'undefined') {
      // نعرض فقط عند تغيّر الحالة لتجنب الإزعاج
    }
    try {
      const warnKey = dailyHasStatus ? ('ok:'+dailyAvailable+':'+dailyRented) : 'bad';
      if (window.__lastDailyWarn !== warnKey) {
        window.__lastDailyWarn = warnKey;
        const isFleetTabActive = (typeof currentActiveTab !== 'undefined' && currentActiveTab === 'fleet');
        if (dailyHasStatus && isFleetTabActive) {
          showToast('✅ تقرير حركة التشغيل مطابق للإكسل اليومي: متاحة ' + dailyAvailable.toLocaleString('en-US') + ' • مؤجرة ' + dailyRented.toLocaleString('en-US') + ' (شامل فرع 0 والإدارة الرئيسية)' + (dailyOnlyCars.length ? ' • أُضيف ' + dailyOnlyCars.length + ' سيارة من اليومي' : ''), 'success', 6000);
        } else if (ops && ops.length > 0 && isFleetTabActive) {
          showToast('ℹ️ أرقام تشغيل الأسطول مستخرجة من قاعدة الأسطول والعمليات اليومية. يمكنك رفع شيت يتضمن «حالة السيارة» لجرد الأسطول مباشرة.', 'info', 6000);
        }
      }
    } catch(e) {}

    // ===== تقرير جاهزية السيارات (مودرن) =====
    const fmt = n => (n || 0).toLocaleString('en-US');
    const pct = (n, total) => total > 0 ? ((n / total) * 100).toFixed(1) + '%' : '0%';
    const today = new Date(); today.setHours(0,0,0,0);
    // التجديدات الجديدة: منتهي + غير مسجل + قريب (غير مسجل كان يُخفى قديماً!)
    let cFahs = 0, cRukha = 0, cTaamin = 0, cTashghil = 0;
    let cFahsExp = 0, cFahsMiss = 0;
    merged.forEach(c => {
      if (c.fahsNeeds) cFahs++;
      if (c.fahsStatus && c.fahsStatus.status === 'منتهي') cFahsExp++;
      if (c.fahsStatus && c.fahsStatus.status === 'غير مسجل') cFahsMiss++;
      if (c.rukhaNeeds) cRukha++;
      if (c.taaminNeeds) cTaamin++;
      if (c.tashNeeds) cTashghil++;
    });
    window.__readinessBreakdown = { cFahs, cRukha, cTaamin, cTashghil, cFahsExp, cFahsMiss };
    // الركود +7 يوم: سجل الحالة في localStorage واحسب المتتالية
    let idleHist = {};
    try { idleHist = JSON.parse(localStorage.getItem('fa_fleet_status_history') || '{}'); } catch(e) {}
    const todayStr = today.toISOString().slice(0,10);
    // حفظ سجل الركود في الخلفية لعدم تجميد الواجهة والتبويب
    const saveIdleHistoryAsync = () => {
      try {
        merged.forEach(c => {
          const pl = c.plate;
          if (!idleHist[pl]) idleHist[pl] = [];
          if (!idleHist[pl].some(x => x.date === todayStr)) idleHist[pl].push({ date: todayStr, status: c.fleetStatus });
          if (idleHist[pl].length > 30) idleHist[pl] = idleHist[pl].slice(-30);
        });
        localStorage.setItem('fa_fleet_status_history', JSON.stringify(idleHist));
      } catch(e) {}
    };
    if (typeof requestIdleCallback !== 'undefined') requestIdleCallback(saveIdleHistoryAsync);
    else setTimeout(saveIdleHistoryAsync, 300);
    let idle7 = 0, idleLoss = 0, mostIdleBranch = '—', mostIdleCount = 0, leastIdleBranch = '—', leastIdleCount = 0;
    const idleBranchMap = {};
    const __hasIdleFile = merged.some(c => c.idleDaysFile !== null && c.idleDaysFile !== undefined);
    merged.forEach(c => {
      let cnt = 0;
      if (__hasIdleFile && c.idleDaysFile !== null && c.idleDaysFile !== undefined) {
        cnt = Math.round(c.idleDaysFile);
      } else {
        const hist = idleHist[c.plate] || [];
        for (let i = hist.length - 1; i >= 0; i--) { if (hist[i].status === 'متاحة للإيجار') cnt++; else break; }
      }
      c.idleDays = cnt;
      const isIdle = c.isAvailable && cnt >= 7;
      if (isIdle) { idle7++; idleLoss += parseFloat(c.dailyRate) || 150; }
      const b = c.branch || 'عام';
      if (!idleBranchMap[b]) idleBranchMap[b] = 0;
      if (isIdle) idleBranchMap[b] ++;
    });
    window.__idleSource = __hasIdleFile ? 'عدد الإيام/تاريخ آخر حركة (من الملف — تفعيل فوري)' : 'سجل تاريخي (يحتاج رفع يومي 7 أيام متتالية)';
    const idleEntries = Object.entries(idleBranchMap).map(([name,count]) => ({name,count}));
    if (idleEntries.length) {
      const srt = [...idleEntries].sort((a,b)=>b.count-a.count);
      mostIdleBranch = srt[0].name; mostIdleCount = srt[0].count;
      leastIdleBranch = srt[srt.length-1].name; leastIdleCount = srt[srt.length-1].count;
    }

    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setWidth = (id, w) => { const el = document.getElementById(id); if (el) el.style.width = Math.min(100, Math.max(0, w)) + '%'; };
    // جاهزية
    setText('fmr-total', fmt(totalFleetCount));
    setText('fmr-ready', fmt(availableCount));
    setText('fmr-ready-pct', pct(availableCount, totalFleetCount));
    setWidth('fmr-ready-bar', totalFleetCount > 0 ? (availableCount/totalFleetCount*100) : 0);
    setText('fmr-fahs', fmt(cFahs)); setText('fmr-fahs-pct', pct(cFahs, totalFleetCount)); setWidth('fmr-fahs-bar', totalFleetCount>0?(cFahs/totalFleetCount*100):0);
    setText('fmr-rukha', fmt(cRukha)); setText('fmr-rukha-pct', pct(cRukha, totalFleetCount)); setWidth('fmr-rukha-bar', totalFleetCount>0?(cRukha/totalFleetCount*100):0);
    setText('fmr-taamin', fmt(cTaamin)); setText('fmr-taamin-pct', pct(cTaamin, totalFleetCount)); setWidth('fmr-taamin-bar', totalFleetCount>0?(cTaamin/totalFleetCount*100):0);
    setText('fmr-tashghil', fmt(cTashghil)); setText('fmr-tashghil-pct', pct(cTashghil, totalFleetCount)); setWidth('fmr-tashghil-bar', totalFleetCount>0?(cTashghil/totalFleetCount*100):0);
    // ركود
    setText('fmr-idle7', fmt(idle7));
    setText('fmr-idle-loss', fmt(Math.round(idleLoss)));
    setText('fmr-most-idle-branch', mostIdleBranch);
    setText('fmr-most-idle-count', fmt(mostIdleCount) + ' سيارة');
    setText('fmr-least-idle-branch', leastIdleBranch);
    setText('fmr-least-idle-count', fmt(leastIdleCount) + ' سيارة');
    // حركة تشغيل
    setText('fmr-available', fmt(availableCount));
    setText('fmr-util', utilRate.toFixed(0) + '%');
    setText('fmr-util-sub', `${rentedCount} من ${operationalTotal} سيارة مؤجرة`);
    setWidth('fmr-util-bar', utilRate);
    setText('fmr-best', bestBranch);
    setText('fmr-best-pct', bestUtil.toFixed(0) + '% تشغيل');
    setText('fmr-worst', worstBranch);
    setText('fmr-worst-pct', worstUtil.toFixed(0) + '% تشغيل');

    // Update KPI UI
    document.getElementById('flt-total-count').textContent = `${totalFleetCount} سيارة`;
    document.getElementById('flt-target-daily').textContent = `${targetDailyRev.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س إيجار يومي مستهدف`;

    document.getElementById('flt-rented-count').textContent = `${rentedCount} سيارة`;
    document.getElementById('flt-utilization-pct').innerHTML = `<i class="fa-solid fa-arrow-trend-up"></i> ${utilRate.toFixed(1)}% نسبة تشغيل الأسطول`;

    document.getElementById('flt-idle-count').textContent = `${idleCount} سيارة`;
    document.getElementById('flt-daily-loss').innerHTML = `<i class="fa-solid fa-arrow-down"></i> ${lostDaily.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س فاقد يومي`;
    document.getElementById('flt-monthly-loss').textContent = `تكلفة الفرصة البديلة شهرياً: ${lostMonthly.toLocaleString('en-US', { maximumFractionDigits: 0 })} ر.س`;

    // تقرير حركة التشغيل (المتاح على مستوى الشركة كلها) — يُحدَّث إن وُجدت عناصر الكارت في الصفحة
    const setTextIfExists = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setHtmlIfExists = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    setTextIfExists('flt-available-count', `${availableCount}`);
    setTextIfExists('fmr-available-count', `${availableCount}`);
    setTextIfExists('flt-util-total', `${utilRate.toFixed(0)}%`);
    setTextIfExists('fmr-util-total', `${utilRate.toFixed(0)}%`);
    setTextIfExists('flt-rented-of-total', `${rentedCount} من ${operationalTotal} سيارة مؤجرة`);
    setTextIfExists('fmr-rented-of-total', `${rentedCount} من ${operationalTotal} سيارة مؤجرة`);
    setTextIfExists('flt-best-branch', `${bestBranch}`);
    setTextIfExists('fmr-best-branch', `${bestBranch}`);
    setTextIfExists('flt-best-util', `${bestUtil.toFixed(0)}% تشغيل`);
    setTextIfExists('fmr-best-util', `${bestUtil.toFixed(0)}% تشغيل`);
    setTextIfExists('flt-worst-branch', `${worstBranch}`);
    setTextIfExists('fmr-worst-branch', `${worstBranch}`);
    setTextIfExists('flt-worst-util', `${worstUtil.toFixed(0)}% تشغيل`);
    setTextIfExists('fmr-worst-util', `${worstUtil.toFixed(0)}% تشغيل`);

    document.getElementById('flt-realization-pct').textContent = `${realizationPct.toFixed(1)}%`;
    document.getElementById('flt-collected-vs-target').textContent = `الفعلي: ${actualCollected.toLocaleString('en-US', { maximumFractionDigits: 0 })} ر.س`;

    // Render Status Distribution Summary Chips
    const statusCounts = {
      'مؤجرة': 0,
      'متاحة للإيجار': 0,
      'تحت الصيانة': 0,
      'حجز': 0,
      'محولة غير مستلمة': 0,
      'أخرى': 0
    };
    fleet.forEach(c => {
      const st = c.fleetStatus || 'أخرى';
      if (statusCounts[st] !== undefined) statusCounts[st]++;
      else statusCounts['أخرى'] = (statusCounts['أخرى'] || 0) + 1;
    });

    const summaryChips = document.getElementById('flt-status-summary-chips');
    if (summaryChips) {
      const statusCounts = {};
      fleet.forEach(c => {
        const st = c.fleetStatus || 'أخرى';
        statusCounts[st] = (statusCounts[st] || 0) + 1;
      });
      let chipsHtml = '';
      const order = ['مؤجرة', 'متاحة للإيجار', 'تحت الصيانة', 'حجز', 'محولة غير مستلمة', 'خدمة', 'مفقودة من عام 2017'];
      order.forEach(st => {
        if (statusCounts[st]) {
          chipsHtml += `<span class="status-badge" style="background:#f1f5f9;color:#0f172a;font-weight:700;border:1px solid #cbd5e1;">${st}: ${statusCounts[st].toLocaleString('en-US')}</span> `;
        }
      });
      // Any other statuses
      Object.keys(statusCounts).forEach(st => {
        if (!order.includes(st)) {
          chipsHtml += `<span class="status-badge" style="background:#f8fafc;color:#475569;border:1px solid #e2e8f0;">${st}: ${statusCounts[st].toLocaleString('en-US')}</span> `;
        }
      });
      summaryChips.innerHTML = chipsHtml;
    }

    // Populate branch filter options
    const branchSet = new Set();
    merged.forEach(c => branchSet.add(c.branch));
    const branchFilter = document.getElementById('flt-branch-filter');
    if (branchFilter) {
      const currentVals = (window.modernMsValues ? window.modernMsValues(branchFilter) : (branchFilter.value && branchFilter.value !== 'all' ? [branchFilter.value] : []));
      branchFilter.innerHTML = '<option value="all">كل الفروع</option>';
      Array.from(branchSet).sort().forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = b;
        branchFilter.appendChild(opt);
      });
      currentVals.forEach(function (v) { var o = branchFilter.querySelector('option[value="' + v + '"]'); if (o) o.selected = true; }); if (!currentVals.length) branchFilter.value = 'all';
    }

    renderFleetCharts(merged);
    applyFleetTableFilters();
  }

  function renderFleetCharts(merged) {
    // 1. Branch Chart: مؤجرة vs متاحة للإيجار (حسب شيت الحالة فقط)
    const branchAgg = {};
    merged.forEach(c => {
      const b = c.branch || 'عام';
      if (!c.isRented && !c.isAvailable) return;
      if (!branchAgg[b]) branchAgg[b] = { rented: 0, idle: 0 };
      if (c.isRented) branchAgg[b].rented++;
      else if (c.isAvailable) branchAgg[b].idle++;
    });

    const branches = Object.keys(branchAgg);
    const rentedData = branches.map(b => branchAgg[b].rented);
    const idleData = branches.map(b => branchAgg[b].idle);

    const ctxB = document.getElementById('fleetBranchChart').getContext('2d');
    if (fleetBranchChartInstance) fleetBranchChartInstance.destroy();
    fleetBranchChartInstance = new Chart(ctxB, {
      type: 'bar',
      data: {
        labels: branches,
        datasets: [
          { label: 'مؤجرة', data: rentedData, backgroundColor: '#10b981', borderRadius: 6 },
          { label: 'متاحة للإيجار', data: idleData, backgroundColor: '#ef4444', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, grid: { color: '#f1f5f9' }, ticks: { stepSize: 1 } }
        },
        plugins: {
          legend: { position: 'top', rtl: true }
        }
      }
    });

    // 2. Top Cars Comparison Chart
    const topCars = [...merged].sort((a,b) => b.collected - a.collected).slice(0, 10);
    const labels = topCars.map(c => c.plate);
    const actuals = topCars.map(c => c.collected);
    const targets = topCars.map(c => c.dailyRate);

    const ctxT = document.getElementById('fleetTopCarsChart').getContext('2d');
    if (fleetTopCarsChartInstance) fleetTopCarsChartInstance.destroy();
    fleetTopCarsChartInstance = new Chart(ctxT, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          { label: 'المحصل الفعلي (ر.س)', data: actuals, backgroundColor: '#0284c7', borderRadius: 6 },
          { label: 'الإيجار المستهدف (ر.س)', data: targets, backgroundColor: '#cbd5e1', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#f1f5f9' } }
        },
        plugins: {
          legend: { position: 'top', rtl: true }
        }
      }
    });
  }

  // ===================== FLEET ULTRA-FAST PAGINATION & SEARCH =====================
  let __fleetTab = 'all';
  let fleetCurrentPage = 1;
  let fleetPageSize = 50;
  let currentFilteredFleet = [];
  let fleetSearchDebounceTimer = null;

  let inspectCurrentPage = 1;
  let inspectPageSize = 50;
  let currentFilteredInspect = [];
  let inspectSearchDebounceTimer = null;

  function debouncedFleetSearch() {
    clearTimeout(fleetSearchDebounceTimer);
    fleetSearchDebounceTimer = setTimeout(() => {
      applyFleetTableFilters(true);
    }, 120);
  }

  function debouncedInspectSearch() {
    clearTimeout(inspectSearchDebounceTimer);
    inspectSearchDebounceTimer = setTimeout(() => {
      renderInspectList(true);
    }, 120);
  }

  function changeFleetPageSize(val) {
    fleetPageSize = val === 'all' ? 'all' : parseInt(val, 10);
    fleetCurrentPage = 1;
    renderFleetTablePage();
  }

  function goFleetPage(page) {
    const totalCount = currentFilteredFleet.length;
    const totalPages = fleetPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / fleetPageSize));
    if (page === 'last') fleetCurrentPage = totalPages;
    else fleetCurrentPage = Math.max(1, Math.min(page, totalPages));
    renderFleetTablePage();
  }

  function prevFleetPage() {
    if (fleetCurrentPage > 1) {
      fleetCurrentPage--;
      renderFleetTablePage();
    }
  }

  function nextFleetPage() {
    const totalCount = currentFilteredFleet.length;
    const totalPages = fleetPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / fleetPageSize));
    if (fleetCurrentPage < totalPages) {
      fleetCurrentPage++;
      renderFleetTablePage();
    }
  }

  function setFleetTab(tab) {
    __fleetTab = tab;
    ['all','inspect','rukha','taamin','tash'].forEach(t => {
      const el = document.getElementById('tab-fleet-' + t);
      if (el) el.classList.toggle('active', t === tab);
    });
    // مزامنة فلتر الفحص مع التبويب
    const inspSel = document.getElementById('flt-inspect-filter');
    if (inspSel) {
      if (tab === 'inspect') { inspSel.value = 'needs'; inspSel.dispatchEvent(new Event('change', { bubbles: true })); }
      else if (tab === 'all') { inspSel.value = 'all'; inspSel.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    applyFleetTableFilters(true);
  }

  function renderInspectList(resetPage = true) {
    const tbody = document.getElementById('inspect-table-tbody');
    if (!tbody) return;
    if (resetPage) inspectCurrentPage = 1;
    const qRaw = (document.getElementById('flt-inspect-search') || {}).value || '';
    const q = normalizePlate(qRaw);
    const list = (cachedFleetMergedData || []).filter(c => c.fahsNeeds);
    currentFilteredInspect = q ? list.filter(c => normalizePlate(c.plate).includes(q) || String(c.model||'').toLowerCase().includes(qRaw.toLowerCase())) : list;
    renderInspectListPage();
  }

  function renderInspectListPage() {
    const tbody = document.getElementById('inspect-table-tbody');
    if (!tbody) return;
    const totalCount = currentFilteredInspect.length;
    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:#94a3b8;">لا توجد سيارات تحتاج فحص مطابقة للبحث</td></tr>';
      updateInspectPaginationUI(0, 0, 0, 1, 1);
      return;
    }

    const totalPages = inspectPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / inspectPageSize));
    if (inspectCurrentPage > totalPages) inspectCurrentPage = totalPages;
    if (inspectCurrentPage < 1) inspectCurrentPage = 1;

    const startIdx = inspectPageSize === 'all' ? 0 : (inspectCurrentPage - 1) * inspectPageSize;
    const endIdx = inspectPageSize === 'all' ? totalCount : Math.min(startIdx + inspectPageSize, totalCount);
    const paged = inspectPageSize === 'all' ? currentFilteredInspect : currentFilteredInspect.slice(startIdx, endIdx);

    const rows = [];
    for (let i = 0; i < paged.length; i++) {
      const c = paged[i];
      const st = c.fahsStatus || { status: 'غير مسجل', days: null };
      rows.push('<tr style="border-bottom:1px solid #f1f5f9;"><td style="padding:9px 10px;color:#64748b;font-weight:700;">' + (startIdx + i + 1) + '</td><td style="padding:9px 10px;font-weight:800;color:#7c3aed;">' + c.plate + '</td><td style="padding:9px 10px;">' + (c.model||'') + '</td><td style="padding:9px 10px;color:#475569;">' + c.branch + '</td><td style="padding:9px 10px;">' + (c.fleetStatus||'') + '</td><td style="padding:9px 10px;">' + fmtExpiryDateJS(st.date) + '</td><td style="padding:9px 10px;">' + expiryBadgeJS(st) + '</td><td style="padding:9px 10px;font-weight:800;">' + (st.days === null || st.days === undefined ? '—' : st.days) + '</td></tr>');
    }
    tbody.innerHTML = rows.join('');
    updateInspectPaginationUI(startIdx + 1, endIdx, totalCount, inspectCurrentPage, totalPages);
  }

  function updateInspectPaginationUI(from, to, total, currPage, totalPages) {
    const infoEl = document.getElementById('inspect-page-info');
    if (infoEl) {
      if (total === 0) infoEl.textContent = 'لا توجد سيارات تحتاج فحص';
      else infoEl.textContent = 'عرض ' + from.toLocaleString('en-US') + ' - ' + to.toLocaleString('en-US') + ' من إجمالي ' + total.toLocaleString('en-US') + ' سيارة تحتاج فحص';
    }
    const currEl = document.getElementById('inspect-page-current');
    if (currEl) {
      currEl.textContent = currPage.toLocaleString('en-US') + ' / ' + totalPages.toLocaleString('en-US');
    }
  }

  function prevInspectPage() {
    if (inspectCurrentPage > 1) {
      inspectCurrentPage--;
      renderInspectListPage();
    }
  }

  function nextInspectPage() {
    const totalCount = currentFilteredInspect.length;
    const totalPages = inspectPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / inspectPageSize));
    if (inspectCurrentPage < totalPages) {
      inspectCurrentPage++;
      renderInspectListPage();
    }
  }

  function applyFleetTableFilters(resetPage = true) {
    if (resetPage) fleetCurrentPage = 1;
    const searchRaw = (document.getElementById('flt-table-search') || {}).value || '';
    const search = searchRaw.toLowerCase().trim();
    const searchPlate = normalizePlate(searchRaw);
    const statusVals = (typeof window.modernMsValues === 'function') ? window.modernMsValues('flt-status-filter') : [ (document.getElementById('flt-status-filter') || {}).value || 'all' ].filter(v => v !== 'all' && v !== '');
    const inspectVals = (typeof window.modernMsValues === 'function') ? window.modernMsValues('flt-inspect-filter') : [ (document.getElementById('flt-inspect-filter') || {}).value || 'all' ].filter(v => v !== 'all' && v !== '');
    const branchVals = (typeof window.modernMsValues === 'function') ? window.modernMsValues('flt-branch-filter') : [ (document.getElementById('flt-branch-filter') || {}).value || 'all' ].filter(v => v !== 'all' && v !== '');

    const sourceData = cachedFleetMergedData || [];
    currentFilteredFleet = sourceData.filter(c => {
      if (__fleetTab === 'inspect' && !c.fahsNeeds) return false;
      if (__fleetTab === 'rukha' && !c.rukhaNeeds) return false;
      if (__fleetTab === 'taamin' && !c.taaminNeeds) return false;
      if (__fleetTab === 'tash' && !c.tashNeeds) return false;
      const statusOk = v => (v === 'rented') ? c.isRented : (v === 'idle') ? !c.isRented : (v === 'sheet_rented') ? c.fleetStatus === 'مؤجرة' : (v === 'sheet_available') ? c.fleetStatus === 'متاحة للإيجار' : (v === 'sheet_maint') ? c.fleetStatus === 'تحت الصيانة' : (v === 'sheet_reserve') ? c.fleetStatus === 'حجز' : (v === 'sheet_transfer') ? c.fleetStatus === 'محولة غير مستلمة' : true;
      if (statusVals.length && !statusVals.some(statusOk)) return false;
      const inspectOk = v => (v === 'needs') ? c.fahsNeeds : (v === 'expired') ? !!(c.fahsStatus && c.fahsStatus.status === 'منتهي') : (v === 'missing') ? !!(c.fahsStatus && c.fahsStatus.status === 'غير مسجل') : (v === 'valid') ? !!(c.fahsStatus && c.fahsStatus.status === 'ساري') : true;
      if (inspectVals.length && !inspectVals.some(inspectOk)) re
      if (branchVals.length && !branchVals.includes(c.branch)) return false;
      if (search) {
        const plateMatch = searchPlate && normalizePlate(c.plate).includes(searchPlate);
        const text = (c.model + ' ' + c.branch + ' ' + c.category + ' ' + (c.fleetStatus || '')).toLowerCase();
        if (!plateMatch && !text.includes(search)) return false;
      }
      return true;
    });

    renderFleetTablePage();
    if (__fleetTab === 'inspect' || document.getElementById('inspect-list-card')) {
      renderInspectList(false);
    }
  }

  function renderFleetTablePage() {
    const tbody = document.getElementById('fleet-table-tbody');
    if (!tbody) return;

    const totalCount = currentFilteredFleet.length;
    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="17" style="text-align:center; padding: 24px; color:#94a3b8;"><i class="fa-solid fa-car-side" style="font-size:2rem; margin-bottom:8px; display:block;"></i>لا توجد سيارات مطابقة لشروط البحث — جرّب كتابة اللوحة بدون مسافات أو غيّر الفلتر</td></tr>';
      updateFleetPaginationUI(0, 0, 0, 1, 1);
      return;
    }

    const totalPages = fleetPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / fleetPageSize));
    if (fleetCurrentPage > totalPages) fleetCurrentPage = totalPages;
    if (fleetCurrentPage < 1) fleetCurrentPage = 1;

    const startIdx = fleetPageSize === 'all' ? 0 : (fleetCurrentPage - 1) * fleetPageSize;
    const endIdx = fleetPageSize === 'all' ? totalCount : Math.min(startIdx + fleetPageSize, totalCount);
    const pagedCars = fleetPageSize === 'all' ? currentFilteredFleet : currentFilteredFleet.slice(startIdx, endIdx);

    const rowsHtml = [];
    for (let i = 0; i < pagedCars.length; i++) {
      const c = pagedCars[i];
      const rowBg = c.fahsNeeds ? '#fff7ed' : (c.isRented ? 'transparent' : '#fff7ed');

      const statusHtml = c.isRented 
        ? '<span style="background:#ecfdf5;color:#047857;padding:3px 8px;border-radius:12px;font-weight:700;font-size:0.75rem;"><i class="fa-solid fa-check"></i> مؤجرة نشطة</span>'
        : '<span style="background:#fef2f2;color:#dc2626;padding:3px 8px;border-radius:12px;font-weight:700;font-size:0.75rem;"><i class="fa-solid fa-xmark"></i> متوقفة شاغرة</span>';

      let fleetStatusBadge = '';
      if (c.fleetStatus === 'مؤجرة') {
        fleetStatusBadge = '<span class="status-badge" style="background:#e0f2fe;color:#0369a1;font-weight:700;"><i class="fa-solid fa-car-side"></i> مؤجرة</span>';
      } else if (c.fleetStatus === 'متاحة للإيجار') {
        fleetStatusBadge = '<span class="status-badge" style="background:#dcfce7;color:#15803d;font-weight:700;"><i class="fa-solid fa-circle-check"></i> متاحة</span>';
      } else if (c.fleetStatus === 'تحت الصيانة') {
        fleetStatusBadge = '<span class="status-badge" style="background:#fef9c3;color:#854d0e;font-weight:700;"><i class="fa-solid fa-wrench"></i> تحت الصيانة</span>';
      } else if (c.fleetStatus === 'حجز') {
        fleetStatusBadge = '<span class="status-badge" style="background:#ede9fe;color:#6d28d9;font-weight:700;"><i class="fa-solid fa-calendar-check"></i> حجز</span>';
      } else if (c.fleetStatus === 'محولة غير مستلمة') {
        fleetStatusBadge = '<span class="status-badge" style="background:#f3e8ff;color:#7e22ce;font-weight:700;"><i class="fa-solid fa-arrows-rotate"></i> محولة غير مستلمة</span>';
      } else {
        fleetStatusBadge = '<span class="status-badge" style="background:#f1f5f9;color:#475569;">' + (c.fleetStatus || 'تشغيلي') + '</span>';
      }

      const varColor = c.variance >= 0 ? '#10b981' : '#ef4444';
      const varSign = c.variance >= 0 ? '+' : '';
      const fahsExp = fmtExpiryDateJS(c.fahsStatus ? c.fahsStatus.date : null);
      const rukExp = fmtExpiryDateJS(c.rukhaStatus ? c.rukhaStatus.date : null);
      const taaExp = fmtExpiryDateJS(c.taaminStatus ? c.taaminStatus.date : null);
      const tashExp = fmtExpiryDateJS(c.tashStatus ? c.tashStatus.date : null);

      rowsHtml.push(
        '<tr style="border-bottom: 1px solid #f1f5f9; background: ' + rowBg + ';">' +
          '<td style="padding: 9px 10px; font-weight: 700; color: #64748b;">' + c.idx + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 800; color: #0284c7;">' + c.plate + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 600;">' + (c.model || '') + ' ' + (c.year || '') + '</td>' +
          '<td style="padding: 9px 10px;"><span style="background:#f1f5f9;padding:2px 8px;border-radius:6px;font-size:0.75rem;">' + (c.category || '') + '</span></td>' +
          '<td style="padding: 9px 10px; color: #475569;">' + (c.branch || '') + '</td>' +
          '<td style="padding: 9px 10px;">' + fleetStatusBadge + '</td>' +
          '<td style="padding: 9px 10px; font-weight:700;">' + fahsExp + '</td>' +
          '<td style="padding: 9px 10px;">' + expiryBadgeJS(c.fahsStatus || {status:'لا بيانات'}) + '</td>' +
          '<td style="padding: 9px 10px;">' + rukExp + (c.rukhaNeeds ? ' ' + expiryBadgeJS(c.rukhaStatus) : '') + '</td>' +
          '<td style="padding: 9px 10px;">' + taaExp + (c.taaminNeeds ? ' ' + expiryBadgeJS(c.taaminStatus) : '') + '</td>' +
          '<td style="padding: 9px 10px;">' + tashExp + (c.tashNeeds ? ' ' + expiryBadgeJS(c.tashStatus) : '') + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 700; color: #0f172a;">' + c.dailyRate.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س</td>' +
          '<td style="padding: 9px 10px;">' + statusHtml + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 700; color: #047857;">' + c.collected.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س</td>' +
          '<td style="padding: 9px 10px; font-weight: 700;">' + c.achievementPct.toFixed(1) + '%</td>' +
          '<td style="padding: 9px 10px; font-weight: 700; color: ' + varColor + '; direction: ltr; text-align: right;">' + varSign + c.variance.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س</td>' +
          '<td style="padding: 9px 10px;">' + (c.assessment || '') + '</td>' +
        '</tr>'
      );
    }

    tbody.innerHTML = rowsHtml.join('');
    updateFleetPaginationUI(startIdx + 1, endIdx, totalCount, fleetCurrentPage, totalPages);
  }

  function updateFleetPaginationUI(from, to, total, currPage, totalPages) {
    const infoEl = document.getElementById('fleet-page-info');
    if (infoEl) {
      if (total === 0) infoEl.textContent = 'لا توجد سيارات مطابقة';
      else infoEl.textContent = 'عرض ' + from.toLocaleString('en-US') + ' - ' + to.toLocaleString('en-US') + ' من إجمالي ' + total.toLocaleString('en-US') + ' سيارة';
    }
    const currEl = document.getElementById('fleet-page-current');
    if (currEl) {
      currEl.textContent = currPage.toLocaleString('en-US') + ' / ' + totalPages.toLocaleString('en-US');
    }
  }

  function exportFleetPerformanceToExcel() {
    if (!cachedFleetMergedData || cachedFleetMergedData.length === 0) {
      showToast('لا توجد بيانات أسطول لتصديرها.', 'error');
      return;
    }

    const exportRows = cachedFleetMergedData.map(c => ({
      'رقم اللوحة': c.plate,
      'الموديل': c.model,
      'سنة الصنع': c.year,
      'الفئة': c.category,
      'الفرع التابع له': c.branch,
      'حالة الأسطول بالشيت': c.fleetStatus || 'أخرى',
      'انتهاء الفحص': c.fahsStatus && c.fahsStatus.date ? fmtExpiryDateJS(c.fahsStatus.date) : '',
      'حالة الفحص': c.fahsStatus ? c.fahsStatus.status : '',
      'انتهاء الرخصة': c.rukhaStatus && c.rukhaStatus.date ? fmtExpiryDateJS(c.rukhaStatus.date) : '',
      'حالة الرخصة': c.rukhaStatus ? c.rukhaStatus.status : '',
      'انتهاء التأمين': c.taaminStatus && c.taaminStatus.date ? fmtExpiryDateJS(c.taaminStatus.date) : '',
      'حالة التأمين': c.taaminStatus ? c.taaminStatus.status : '',
      'انتهاء بطاقة التشغيل': c.tashStatus && c.tashStatus.date ? fmtExpiryDateJS(c.tashStatus.date) : '',
      'حالة بطاقة التشغيل': c.tashStatus ? c.tashStatus.status : '',
      'الإيجار اليومي المستهدف (ر.س)': c.dailyRate,
      'الحالة التشغيلية اليوم': c.isRented ? 'مؤجرة نشطة' : 'متوقفة شاغرة',
      'المحصل الفعلي اليوم (ر.س)': c.collected,
      'نسبة الإنجاز %': c.achievementPct.toFixed(1) + '%',
      'الفارق عن المستهدف (ر.س)': c.variance
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Fleet_Performance');
    XLSX.writeFile(wb, 'تقرير_أداء_أسطول_الشركة_والإيجار_اليومي.xlsx');
    showToast('تم تصدير تقرير أداء أسطول الشركة بنجاح!', 'success');
  }


