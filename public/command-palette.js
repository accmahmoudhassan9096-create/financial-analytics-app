/* Global command palette (Ctrl+K) and keyboard shortcuts. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let open = false, items = [], active = 0;

  const EXTRA_SECTIONS = [
    { id: 'dashboard', label: 'لوحة القيادة', icon: 'fa-gauge-high' },
    { id: 'fleet', label: 'الأسطول', icon: 'fa-car' },
    { id: 'data-hub', label: 'مركز البيانات والرفع', icon: 'fa-cloud-arrow-up' }
  ];

  const ACTIONS = [
    { label: 'مزامنة من Supabase', icon: 'fa-arrows-rotate', hint: 'إجراء', run: () => (typeof syncFromSupabase === 'function' ? syncFromSupabase() : null) },
    { label: 'رفع الشيت اليومي', icon: 'fa-cloud-arrow-up', hint: 'إجراء', run: () => (typeof triggerFileUpload === 'function' ? triggerFileUpload() : null) },
    { label: 'تبديل الوضع الليلي', icon: 'fa-moon', hint: 'إجراء', run: () => (typeof toggleDarkMode === 'function' ? toggleDarkMode() : null) },
    { label: 'مسار الرفع للسحابة (.xls / .xml)', icon: 'fa-database', hint: 'إجراء', run: () => { const el = $('analytics-cloud-upload-file'); if (el && !el.disabled) el.click(); } },
    { label: 'تسجيل الخروج', icon: 'fa-right-from-bracket', hint: 'إجراء', run: () => (typeof handleLogout === 'function' ? handleLogout() : null) }
  ];

  function buildItems(query) {
    const q = String(query || '').trim().toLowerCase();
    const sections = [];
    const seen = new Set();
    const push = (id, label, icon) => { if (seen.has(id)) return; seen.add(id); sections.push({ id, label, icon, kind: 'section' }); };
    if (typeof SECTION_GROUPS === 'object' && SECTION_GROUPS) {
      for (const [gid, group] of Object.entries(SECTION_GROUPS)) {
        push(gid, group.label, group.icon);
        (group.children || []).forEach(c => push(c.id, c.label, c.icon));
      }
    }
    EXTRA_SECTIONS.forEach(s => push(s.id, s.label, s.icon));
    const canAccess = id => (typeof canUserAccessSection === 'function' ? canUserAccessSection(id) : true);
    const sectionItems = sections.filter(s => canAccess(s.id)).map(s => ({ ...s, run: () => (typeof switchSection === 'function' ? switchSection(s.id) : null) }));
    const actionItems = ACTIONS.map(a => ({ ...a, kind: 'action' }));
    return [...sectionItems, ...actionItems].filter(item => !q || item.label.toLowerCase().includes(q));
  }

  function render() {
    const list = $('cmd-list');
    if (!list) return;
    list.replaceChildren();
    if (!items.length) {
      const d = document.createElement('div');
      d.className = 'cmd-empty';
      d.textContent = 'لا توجد نتائج';
      list.appendChild(d);
      return;
    }
    if (active >= items.length) active = items.length - 1;
    items.forEach((item, i) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'cmd-item' + (i === active ? ' active' : '');
      row.setAttribute('role', 'option');
      const icon = document.createElement('i');
      icon.className = 'fa-solid ' + item.icon;
      const label = document.createElement('span');
      label.className = 'cmd-label';
      label.textContent = item.label;
      const hint = document.createElement('span');
      hint.className = 'cmd-hint';
      hint.textContent = item.hint || 'قسم';
      row.append(icon, label, hint);
      row.addEventListener('click', () => execute(item));
      list.appendChild(row);
    });
  }

  function execute(item) {
    close();
    try { item.run(); } catch (_) {}
  }

  function openPalette(prefill) {
    const overlay = $('cmd-palette'), input = $('cmd-input');
    if (!overlay || !input) return;
    open = true;
    overlay.hidden = false;
    document.body.classList.add('cmd-open');
    input.value = prefill || '';
    items = buildItems(input.value);
    active = 0;
    render();
    input.focus();
    input.select();
  }

  function close() {
    const overlay = $('cmd-palette');
    if (overlay) overlay.hidden = true;
    open = false;
    document.body.classList.remove('cmd-open');
  }

  function onInput() {
    items = buildItems($('cmd-input')?.value || '');
    active = 0;
    render();
  }

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open ? close() : openPalette();
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % Math.max(items.length, 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + Math.max(items.length, 1)) % Math.max(items.length, 1); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (items[active]) execute(items[active]); }
  });

  document.addEventListener('DOMContentLoaded', () => {
    const input = $('cmd-input');
    if (input) input.addEventListener('input', onInput);
    const overlay = $('cmd-palette');
    if (overlay) overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  });

  window.CommandPalette = { open: openPalette, close, _buildItems: buildItems };
})();
