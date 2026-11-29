/* ==========================================================================
   filters-modern.js — مكوّن الفلاتر الحديثة متعددة الاختيار (المرحلة 2B)
   --------------------------------------------------------------------------
   يحوّل أي عنصر <select data-modern-ms> إلى قائمة منسدلة حديثة:
   زر + شارة عدّاد + لوحة زجاجية فيها بحث داخلي، وزرّا (الكل / إلغاء)،
   وقائمة خيارات بمربعات اختيار. لا شيء محدد = الكل (كما في الفلاتر العامة).
   - يزامن الاختيارات مع عنصر <select> الأصلي (multiple) ويطلق حدث change
     فيعمل مع معالجات onchange الحالية دون تغيير منطق الفلاتر.
   - يعيد بناء قائمة الخيارات تلقائياً عند تغيّر خيارات <select> الأصلية
     (MutationObserver) لأن بعض القوائم تُعبَّأ ديناميكياً (فروع الأسطول).
   - دالة عامة: window.modernMsValues(id) — القيم المحددة بدون «الكل».
   ========================================================================== */
(function () {
  'use strict';

  /* قراءة القيم المحددة من <select> (أحادي أو متعدد) مع تجاهل قيمة «الكل» */
  function modernMsValues(selectOrId) {
    var el = typeof selectOrId === 'string' ? document.getElementById(selectOrId) : selectOrId;
    if (!el || !el.options) return [];
    var out = [];
    for (var i = 0; i < el.options.length; i++) {
      var opt = el.options[i];
      if (opt.selected && opt.value !== '' && opt.value !== 'all') out.push(opt.value);
    }
    return out;
  }
  window.modernMsValues = modernMsValues;

  function realOptions(select) {
    var out = [];
    for (var i = 0; i < select.options.length; i++) {
      var opt = select.options[i];
      if (opt.value === '' || opt.value === 'all') continue;
      out.push({ value: opt.value, label: (opt.textContent || opt.value).trim() });
    }
    return out;
  }

  function labelFor(select) {
    if (select.dataset.msLabel) return select.dataset.msLabel;
    var prev = select.previousElementSibling;
    if (prev && prev.tagName && /label/i.test(prev.tagName)) {
      return prev.textContent.replace(/[:：]\s*$/, '').trim();
    }
    return 'تصفية';
  }

  function syncSelect(select, values) {
    var has = !!(values && values.length);
    for (var i = 0; i < select.options.length; i++) {
      var opt = select.options[i];
      if (opt.value === '' || opt.value === 'all') { opt.selected = !has; continue; }
      opt.selected = has && values.indexOf(opt.value) !== -1;
    }
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function closeAllPanels() {
    document.querySelectorAll('.mm-panel.mm-open').forEach(function (p) {
      p.classList.remove('mm-open');
      p.style.display = 'none';
    });
    document.querySelectorAll('.mm-btn[aria-expanded="true"]').forEach(function (b) {
      b.setAttribute('aria-expanded', 'false');
    });
  }

  function enhanceSelect(select) {
    if (!select || select.dataset.mmDone === '1') return;
    select.dataset.mmDone = '1';
    select.multiple = true;
    select.setAttribute('aria-hidden', 'true');
    select.style.display = 'none';

    var label = labelFor(select);

    var wrap = document.createElement('div');
    wrap.className = 'mm-wrap';
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mm-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.title = label + ' (متعدد)';

    var btnLabel = document.createElement('span');
    btnLabel.className = 'mm-btn-label';
    btnLabel.textContent = label;
    var allHint = document.createElement('span');
    allHint.className = 'mm-all-hint';
    allHint.textContent = '(الكل)';
    var chip = document.createElement('span');
    chip.className = 'mm-chip';
    chip.style.display = 'none';
    chip.textContent = '0';
    var chev = document.createElement('span');
    chev.className = 'mm-chevron';
    chev.textContent = '▾';
    btn.appendChild(btnLabel);
    btn.appendChild(allHint);
    btn.appendChild(chip);
    btn.appendChild(chev);

    var panel = document.createElement('div');
    panel.className = 'mm-panel';
    panel.style.display = 'none';

    var head = document.createElement('div');
    head.className = 'mm-head';
    var headTitle = document.createElement('span');
    headTitle.className = 'mm-title';
    headTitle.textContent = label;
    var headActions = document.createElement('div');
    headActions.className = 'mm-actions';
    var btnAll = document.createElement('button');
    btnAll.type = 'button';
    btnAll.className = 'mm-quick';
    btnAll.textContent = 'الكل';
    var btnNone = document.createElement('button');
    btnNone.type = 'button';
    btnNone.className = 'mm-quick';
    btnNone.textContent = 'إلغاء';
    headActions.appendChild(btnAll);
    headActions.appendChild(btnNone);
    head.appendChild(headTitle);
    head.appendChild(headActions);

    var searchWrap = document.createElement('div');
    searchWrap.className = 'mm-search-wrap';
    var searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'mm-search';
    searchInput.placeholder = 'بحث في ' + label + '...';
    searchInput.setAttribute('aria-label', 'بحث في ' + label);
    searchWrap.appendChild(searchInput);

    var list = document.createElement('div');
    list.className = 'mm-list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-multiselectable', 'true');

    panel.appendChild(head);
    panel.appendChild(searchWrap);
    panel.appendChild(list);
    wrap.appendChild(btn);
    wrap.appendChild(panel);

    function currentValues() { return modernMsValues(select); }

    function renderButton() {
      var vals = currentValues();
      if (vals.length > 0) {
        chip.textContent = String(vals.length);
        chip.style.display = 'inline-flex';
        allHint.style.display = 'none';
        btn.classList.add('mm-active');
      } else {
        chip.style.display = 'none';
        allHint.style.display = '';
        btn.classList.remove('mm-active');
      }
    }

    function renderList() {
      var vals = currentValues();
      var q = (searchInput.value || '').trim();
      var qLower = q.toLowerCase();
      list.innerHTML = '';
      var shown = 0;
      realOptions(select).forEach(function (o) {
        if (q && o.label.indexOf(q) === -1 && o.value.toLowerCase().indexOf(qLower) === -1) return;
        shown++;
        var row = document.createElement('label');
        row.className = 'mm-opt';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = o.value;
        cb.checked = vals.indexOf(o.value) !== -1;
        cb.addEventListener('change', function () {
          var next = currentValues();
          if (cb.checked) {
            if (next.indexOf(o.value) === -1) next.push(o.value);
          } else {
            next = next.filter(function (v) { return v !== o.value; });
          }
          syncSelect(select, next);
          renderButton();
          renderList();
        });
        var txt = document.createElement('span');
        txt.className = 'mm-opt-text';
        txt.textContent = o.label;
        row.appendChild(cb);
        row.appendChild(txt);
        list.appendChild(row);
      });
      if (!shown) {
        var empty = document.createElement('div');
        empty.className = 'mm-empty';
        empty.textContent = 'لا توجد نتائج مطابقة';
        list.appendChild(empty);
      }
    }

    btnAll.addEventListener('click', function () {
      var all = realOptions(select).map(function (o) { return o.value; });
      syncSelect(select, all);
      renderButton();
      renderList();
    });
    btnNone.addEventListener('click', function () {
      syncSelect(select, []);
      renderButton();
      renderList();
    });
    searchInput.addEventListener('input', renderList);

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var wasOpen = panel.classList.contains('mm-open');
      closeAllPanels();
      if (!wasOpen) {
        searchInput.value = '';
        renderList();
        panel.classList.add('mm-open');
        panel.style.display = 'block';
        btn.setAttribute('aria-expanded', 'true');
        searchInput.focus();
      }
    });
    panel.addEventListener('click', function (e) { e.stopPropagation(); });

    // إعادة مزامنة الواجهة عند تغيير <select> من خارج المكوّن (مثال: زر إعادة تعيين)
    select.addEventListener('change', function () { renderButton(); renderList(); });

    // إعادة بناء القائمة عند تغيّر خيارات <select> الأصلية (تعبئة ديناميكية)
    if (window.MutationObserver) {
      var obs = new MutationObserver(function () { renderList(); renderButton(); });
      obs.observe(select, { childList: true });
    }

    renderButton();
    renderList();
  }

  function initModernMultiSelects() {
    document.querySelectorAll('select[data-modern-ms]').forEach(enhanceSelect);
  }

  function boot() {
    initModernMultiSelects();
    // بعض الأقسام تُبنى بعد تحميل البيانات — أعد الفحص بعد ثانيتين
    setTimeout(initModernMultiSelects, 2000);
  }

  document.addEventListener('click', function () { closeAllPanels(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAllPanels(); });
  window.refreshModernMs = initModernMultiSelects;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
