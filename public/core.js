  // Global Chart.js performance & typography defaults
  if (typeof Chart !== 'undefined' && Chart.defaults) {
    Chart.defaults.font.family = "'IBM Plex Sans Arabic', 'Cairo', sans-serif";
    Chart.defaults.animation = { duration: 600 };
    if (Chart.defaults.elements && Chart.defaults.elements.line) { Chart.defaults.elements.line.borderWidth = 2; }
    if (Chart.defaults.scale && Chart.defaults.scale.grid) { Chart.defaults.scale.grid.color = 'rgba(148,163,184,0.08)'; }
  }

// core.js — الوحدة الأساسية: الحالة والتهيئة والدخول وRBAC والمستخدمون وتوجيه الأقسام (app.js 1-1185).
// Core module: state, init, auth, RBAC, users, section routing. Source: app.js lines 1-1185.
// app.js — السكربت الرئيسي المستخرج من index.html (Split step 2a — نقل حرفي دون أي تعديل منطقي)
// Main application script extracted verbatim from index.html. Loaded before executive-report.js.
const APP_VERSION = 'v5.0.3';
  // State
  let globalData = [];
  let currentFilteredData = [];
  let masterOriginalData = [];

  function getActiveMasterData() {
    if (masterOriginalData && Array.isArray(masterOriginalData) && masterOriginalData.length > 0) {
      return masterOriginalData;
    }
    if (globalData && Array.isArray(globalData) && globalData.length > 0) {
      return globalData;
    }
    if (window.masterOriginalData && Array.isArray(window.masterOriginalData) && window.masterOriginalData.length > 0) {
      return window.masterOriginalData;
    }
    if (window.globalData && Array.isArray(window.globalData) && window.globalData.length > 0) {
      return window.globalData;
    }
    return [];
  }

  function getActiveDataset() {
    if (isGlobalFilteringActive) {
      return Array.isArray(currentFilteredData) ? currentFilteredData : [];
    }
    if (currentFilteredData && Array.isArray(currentFilteredData) && currentFilteredData.length > 0) {
      return currentFilteredData;
    }
    return getActiveMasterData();
  }
  let perfChartInstance = null;
  let donutChartInstance = null;
  let trendChartInstance = null;
  let branchCompareChartInstance = null;
  // let paymentMixCompareChartInstance = null;
  let predictiveChartInstance = null;
  let discBranchChartInstance = null;
  let discEmployeeChartInstance = null;
  let currentCompareMode = 'dod';
  let _lastAutoDailyKey = null;
  let _isAutoSavingDaily = false;

  // Initialize
  window.addEventListener('DOMContentLoaded', async () => {
    document.querySelectorAll('#app-version-sidebar, #app-version-hero, #app-version-settings').forEach(el => el.textContent = APP_VERSION);
    try { console.info('%cمنصة التحليل المالي ' + APP_VERSION, 'color:#0284c7;font-weight:bold;'); } catch (e) {}
    if (localStorage.getItem('fa_theme') === 'dark') {
      document.body.classList.add('dark-theme');
      document.querySelectorAll('[title="المظهر الليلي"] i').forEach(i => i.className = 'fa-regular fa-sun dark-toggle-icon');
    }
    initDefaultCharts();
    try { const t = document.getElementById('auto-save-toggle'); if (t) t.checked = isAutoSaveEnabled(); } catch (e) {}

    showLoginGate();
    const recoveryLanding = new URLSearchParams(location.search).has('code') ||
      new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery';
    try {
      if (!supabaseClient) await initSupabase();
      supabaseClient?.auth?.onAuthStateChange?.((event, session) => {
        if (event === 'PASSWORD_RECOVERY' && session?.user?.id) {
          recoveryUserId = session.user.id;
          recoveryPanelActive = true;
          verifiedAppProfile = null;
          archiveLoadGeneration++;
          showRecoveryPanel();
        } else if (event === 'SIGNED_OUT') {
          recoveryUserId = null;
        }
      });
    } catch (_) {}
    if (!recoveryLanding) {
      try { verifiedAppProfile = await checkAppProfile(); } catch (_) {}
      if (recoveryPanelActive) verifiedAppProfile = null;
    } else if (!recoveryPanelActive) {
      gateMsg('جارٍ التحقق من رابط الاستعادة. إذا لم يظهر نموذج كلمة المرور، اطلب رابطًا جديدًا من نفس المتصفح.', false);
    }
    if (isUserAuthenticated()) {
      loadDefaultData();
      currentUser = getActiveSessionUser();
      hideLoginGate();
    const searchInputEl = document.getElementById('gf-search');
    if (searchInputEl && searchInputEl.value && searchInputEl.value.includes('@')) {
      searchInputEl.value = '';
    }
      applyUserPermissions(currentUser);
      try {
        const h = location.hash.replace('#/', '').replace('#', '');
        if (h && canUserAccessSection(h)) {
          const el = document.querySelector(`.sidebar-item[onclick*="'${h}'"]`) || document.querySelector(`.sidebar-item[onclick*='"${h}"']`);
          switchSection(h, el);
        } else {
          const fallback = (currentUser && currentUser.role === 'operations') ? 'fleet' : 'dashboard';
          const el = document.querySelector(`.sidebar-item[onclick*="'${fallback}'"]`);
          if (el) switchSection(fallback, el);
        }
      } catch (e) {}
    } else if (!recoveryLanding && !recoveryPanelActive) {
      showLoginGate();
    }
  });

  window.addEventListener('hashchange', () => {
    if (!isUserAuthenticated()) {
      showLoginGate();
      return;
    }
    const h = location.hash.replace('#/', '').replace('#', '');
    if (!h) {
      const fallback = (currentUser && currentUser.role === 'operations') ? 'fleet' : 'dashboard';
      const el = document.querySelector(`.sidebar-item[onclick*="'${fallback}'"]`);
      switchSection(fallback, el);
      return;
    }
    if (!canUserAccessSection(h)) {
      showToast('⛔ عذراً، حسابك لا يملك صلاحية الوصول إلى هذا القسم.', 'error');
      const fallback = (currentUser && currentUser.role === 'operations') ? 'fleet' : 'dashboard';
      const el = document.querySelector(`.sidebar-item[onclick*="'${fallback}'"]`);
      switchSection(fallback, el);
      return;
    }
    const el = document.querySelector(`.sidebar-item[onclick*="'${h}'"]`) || document.querySelector(`.sidebar-item[onclick*='"${h}"']`);
    switchSection(h, el);
  });

  function toggleSidebar() {
    document.body.classList.toggle('sidebar-open');
  }

  // Switch Sections — كل تبويب يعرض شاشة ومحتوى مختلف بالكامل دون تكرار
  let currentActiveTab = 'dashboard';

  
  // =========================================================================
  // RBAC & ROLE-BASED ACCESS CONTROL (نظام الصلاحيات وإدارة المستخدمين)
  // =========================================================================
  const ROLES_CONFIG = {
    admin: {
      name: 'المدير التنفيذي / المسؤول',
      nameEn: 'System Administrator',
      badgeClass: 'badge-admin',
      badgeLabel: '👑 مدير النظام',
      color: '#0284c7',
      icon: 'fa-shield-halved',
      allowedSections: [
        'dashboard', 'trial-balance', 'comparisons', 'forecast', 'opportunity', 'risk',
        'fleet', 'contracts', 'branches', 'branch-evolution',
        'reports', 'exec-report', 'revenue', 'expense', 'cashflow', 'debts', 'discounts',
        'table', 'users', 'settings', 'help',
        'operations', 'analytics', 'finance', 'data-hub', 'admin'
      ],
      canUploadDaily: true,
      canUploadFleet: true,
      canSaveCloud: true,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: true,
      canManageSupabase: true,
      canManageUsers: true,
      canViewSensitiveFinancials: true
    },
    auditor: {
      name: 'المدير المالي والمدقق',
      nameEn: 'Financial Auditor',
      badgeClass: 'badge-auditor',
      badgeLabel: '📊 مدقق مالي',
      color: '#10b981',
      icon: 'fa-file-invoice-dollar',
      allowedSections: [
        'dashboard', 'trial-balance', 'comparisons', 'forecast', 'risk',
        'reports', 'exec-report', 'revenue', 'expense', 'cashflow', 'debts', 'discounts',
        'table', 'help', 'operations', 'analytics', 'finance', 'data-hub', 'admin'
      ],
      canUploadDaily: true,
      canUploadFleet: false,
      canSaveCloud: true,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: true,
      canManageSupabase: false,
      canManageUsers: false,
      canViewSensitiveFinancials: true
    },
    operations: {
      name: 'مدير التشغيل والأسطول',
      nameEn: 'Operations & Fleet Manager',
      badgeClass: 'badge-operations',
      badgeLabel: '🚗 مدير تشغيل',
      color: '#f59e0b',
      icon: 'fa-car-side',
      allowedSections: [
        'dashboard', 'exec-report', 'fleet', 'contracts', 'branches', 'branch-evolution', 'risk', 'table', 'help', 'operations', 'analytics', 'finance', 'data-hub', 'admin'
      ],
      canUploadDaily: false,
      canUploadFleet: true,
      canSaveCloud: false,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: false,
      canManageSupabase: false,
      canManageUsers: false,
      canViewSensitiveFinancials: false
    },
    viewer: {
      name: 'مشرف فرع / مشاهد',
      nameEn: 'Branch Supervisor',
      badgeClass: 'badge-viewer',
      badgeLabel: '👁️ مشاهد فرع',
      color: '#8b5cf6',
      icon: 'fa-eye',
      allowedSections: [
        'dashboard', 'exec-report', 'branches', 'risk', 'table', 'help', 'operations', 'analytics', 'finance', 'admin'
      ],
      canUploadDaily: false,
      canUploadFleet: false,
      canSaveCloud: false,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: false,
      canManageSupabase: false,
      canManageUsers: false,
      canViewSensitiveFinancials: false
    }
  };

  // Default initial users
  // Default initial users with secure role-based credentials
  let currentUsersList = [];
  try {
    localStorage.removeItem('fa_users_list');
    localStorage.removeItem('fa_active_user');
    localStorage.removeItem('fa_session_token');
    sessionStorage.removeItem('fa_active_user');
    sessionStorage.removeItem('fa_session_token');
  } catch (_) {}

  let currentUser = null;
  let verifiedAppProfile = null;
  let recoveryUserId = null;
  let recoveryPanelActive = false;
  let archiveLoadGeneration = 0;
  function isUserAuthenticated() { return Boolean(verifiedAppProfile); }
  function getActiveSessionUser() { return verifiedAppProfile; }

  async function checkAppProfile() {
    if (!supabaseClient) await initSupabase();
    if (!supabaseClient) return null;
    const res = await supabaseClient.auth.getUser();
    if (res.error || !res.data?.user) return null;
    const u = res.data.user;
    const {data:p,error} = await supabaseClient.from('user_profiles')
      .select('id,email,full_name,role,allowed_branch,is_active').eq('id',u.id).single();
    if (error || !p || !p.is_active || !ROLES_CONFIG[p.role] || (['viewer','operations'].includes(p.role) && !p.allowed_branch)) return null;
    return {id:u.id,email:u.email,name:p.full_name || u.email,username:u.email,role:p.role,allowedBranch:p.allowed_branch,isActive:true,isSupabaseAuth:true};
  }

  function showLoginGate() {
    document.body.classList.add('app-locked');
    const gate = document.getElementById('app-login-gate');
    if (gate) gate.style.display = 'flex';
    const err = document.getElementById('login-gate-error');
    if (err) err.style.display = 'none';
  }

  function hideLoginGate() {
    document.body.classList.remove('app-locked');
    const gate = document.getElementById('app-login-gate');
    if (gate) gate.style.display = 'none';
  }

  function toggleGatePasswordVisibility() {
    const inp = document.getElementById('gate-password');
    const eye = document.getElementById('gate-pwd-eye');
    if (!inp) return;
    if (inp.type === 'password') {
      inp.type = 'text';
      if (eye) eye.className = 'fa-regular fa-eye-slash';
    } else {
      inp.type = 'password';
      if (eye) eye.className = 'fa-regular fa-eye';
    }
  }

  function gateMsg(text, isError) {
    const err = document.getElementById('login-gate-error');
    const errText = document.getElementById('login-gate-error-text');
    if (!err || !errText) return;
    errText.innerText = text;
    err.style.display = 'flex';
    err.style.borderColor = isError ? '' : '#10b981';
  }

  function toggleResetRequest(show) {
    const login = document.getElementById('gate-login-form');
    const reset = document.getElementById('gate-reset-request');
    const forgot = document.getElementById('gate-forgot-link');
    if (login) login.style.display = show ? 'none' : '';
    if (reset) reset.style.display = show ? '' : 'none';
    if (forgot) forgot.style.display = show ? 'none' : '';
    const err = document.getElementById('login-gate-error');
    if (err) err.style.display = 'none';
  }

  function showRecoveryPanel(show = true) {
    const recovery = document.getElementById('gate-recovery-form');
    const login = document.getElementById('gate-login-form');
    const reset = document.getElementById('gate-reset-request');
    const forgot = document.getElementById('gate-forgot-link');
    if (recovery) recovery.style.display = show ? '' : 'none';
    if (login) login.style.display = show ? 'none' : '';
    if (reset) reset.style.display = 'none';
    if (forgot) forgot.style.display = show ? 'none' : '';
    if (show) {
      document.body.classList.add('app-locked');
      const gate = document.getElementById('app-login-gate');
      if (gate) gate.style.display = 'flex';
      gateMsg('أدخل كلمة مرور جديدة لحسابك.', false);
    }
  }

  async function handleResetRequest(event) {
    event.preventDefault();
    const email = (document.getElementById('gate-reset-email')?.value || '').trim();
    if (!email.includes('@')) { gateMsg('أدخل بريدًا إلكترونيًا صحيحًا.', true); return; }
    try {
      if (!supabaseClient) await initSupabase();
      if (!supabaseClient) throw new Error('no client');
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
      if (error) throw error;
      toggleResetRequest(false);
      gateMsg('إن كان البريد مسجلًا فستصلك رسالة استعادة. افتح الرابط من نفس المتصفح.', false);
    } catch (e) {
      gateMsg('تعذر إرسال رابط الاستعادة الآن. حاول لاحقًا.', true);
    }
  }

  async function handleRecoverySubmit(event) {
    event.preventDefault();
    const p1 = document.getElementById('gate-new-password')?.value || '';
    const p2 = document.getElementById('gate-new-password2')?.value || '';
    if (p1.length < 8 || p1 !== p2) { gateMsg('كلمتا المرور غير متطابقتين أو أقل من 8 أحرف.', true); return; }
    if (!recoveryPanelActive || !recoveryUserId || !supabaseClient) {
      gateMsg('اطلب رابط استعادة جديدًا وافتحه من نفس المتصفح.', true); return;
    }
    const recoveryId = recoveryUserId;
    const submit = event.currentTarget?.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    let changed = false;
    try {
      const { data, error: verifyError } = await supabaseClient.auth.getUser();
      if (verifyError || data?.user?.id !== recoveryId || recoveryUserId !== recoveryId) throw new Error('invalid recovery session');
      const { error } = await supabaseClient.auth.updateUser({ password: p1 });
      if (error) throw error;
      changed = true;
      recoveryUserId = null;
      await supabaseClient.auth.signOut({scope: 'local'});
    } catch (_) {
      gateMsg(changed ? 'حُفظت كلمة المرور. أعد فتح صفحة تسجيل الدخول.' : 'تعذر حفظ كلمة المرور. تحقق من شروط كلمة المرور أو اطلب رابطًا جديدًا.', true);
    } finally {
      for (const id of ['gate-new-password', 'gate-new-password2']) {
        const input = document.getElementById(id);
        if (input) input.value = '';
      }
      if (submit) submit.disabled = false;
    }
    if (changed) {
      recoveryPanelActive = false;
      try { history.replaceState(null, '', location.pathname); } catch (_) {}
      showRecoveryPanel(false);
      gateMsg('حُفظت كلمة المرور. سجّل الدخول ببريدك وكلمة المرور الجديدة.', false);
    }
  }

  function fillGateCredentials(username, password) {
    const uInp = document.getElementById('gate-username');
    const pInp = document.getElementById('gate-password');
    if (uInp) uInp.value = username;
    if (pInp) pInp.value = password;
    const err = document.getElementById('login-gate-error');
    if (err) err.style.display = 'none';
  }

  function toggleGateDemoAccounts() {
    const list = document.getElementById('gate-demo-list');
    const chev = document.getElementById('gate-demo-chevron');
    if (!list) return;
    if (list.style.display === 'none' || list.style.display === '') {
      list.style.display = 'grid';
      if (chev) chev.className = 'fa-solid fa-chevron-up';
    } else {
      list.style.display = 'none';
      if (chev) chev.className = 'fa-solid fa-chevron-down';
    }
  }

  async function handleGateLogin(e) {
    if (e) e.preventDefault();
    const usernameOrEmail = (document.getElementById('gate-username')?.value || '').trim();
    const password = (document.getElementById('gate-password')?.value || '').trim();
    const rememberMe = document.getElementById('gate-remember-me')?.checked ?? true;
    const errBox = document.getElementById('login-gate-error');
    const errText = document.getElementById('login-gate-error-text');
    const submitBtn = document.getElementById('btn-gate-submit');
    const loadingInd = document.getElementById('gate-loading-indicator');

    if (!usernameOrEmail || !password) {
      if (errBox && errText) {
        errText.innerText = 'الرجاء إدخال اسم المستخدم وكلمة المرور.';
        errBox.style.display = 'flex';
      }
      return;
    }

    if (errBox) errBox.style.display = 'none';
    if (loadingInd) loadingInd.style.display = 'inline-block';
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (!supabaseClient) await initSupabase();
      if (!supabaseClient || !usernameOrEmail.includes('@')) throw Error('email required');
      const {error} = await supabaseClient.auth.signInWithPassword({email:usernameOrEmail,password});
      if (error) throw error;
      verifiedAppProfile = await checkAppProfile();
      if (!verifiedAppProfile) {
        await supabaseClient.auth.signOut({scope:'local'});
        throw Error('profile not authorized');
      }
      loginSuccess(verifiedAppProfile, rememberMe);
      loadDefaultData();
      return;
    } catch (_) {}

    // Authentication Failed
    if (loadingInd) loadingInd.style.display = 'none';
    if (submitBtn) submitBtn.disabled = false;
    if (errBox && errText) {
      errText.innerText = 'اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التأكد والمحاولة مجدداً.';
      errBox.style.display = 'flex';
      const card = document.querySelector('.login-gate-card');
      if (card) {
        card.style.animation = 'none';
        card.offsetHeight;
        card.style.animation = 'shake 0.4s ease-in-out';
      }
    }
  }

  function loginSuccess(user, rememberMe) {
    if (!verifiedAppProfile || verifiedAppProfile.id !== user?.id) return;
    currentUser = verifiedAppProfile;
    user = currentUser;
    hideLoginGate();
    const searchInputEl = document.getElementById('gf-search');
    if (searchInputEl && searchInputEl.value && searchInputEl.value.includes('@')) {
      searchInputEl.value = '';
    }
    applyUserPermissions(user);

    const roleName = ROLES_CONFIG[user.role]?.name || user.role;
    showToast(`مرحباً بك: ${user.name} (${roleName}) - تم تسجيل الدخول بنجاح!`, 'success');

    // Route to permitted section
    try {
      const h = location.hash.replace('#/', '').replace('#', '');
      if (h && canUserAccessSection(h)) {
        switchSection(h);
      } else {
        const fallback = (user.role === 'operations') ? 'fleet' : 'dashboard';
        switchSection(fallback);
      }
    } catch (e) {}

    const submitBtn = document.getElementById('btn-gate-submit');
    const loadingInd = document.getElementById('gate-loading-indicator');
    if (submitBtn) submitBtn.disabled = false;
    if (loadingInd) loadingInd.style.display = 'none';
  }

  function handleLogout() {
    verifiedAppProfile = null;
    archiveLoadGeneration++;
    window.masterOriginalData = masterOriginalData = [];
    window.globalData = globalData = [];
    window.currentFilteredData = currentFilteredData = [];
    window.companyFleet = [];
    if (typeof archiveWindowCache !== 'undefined') archiveWindowCache.clear();
    localStorage.removeItem('fa_session_token');
    localStorage.removeItem('fa_active_user');
    sessionStorage.removeItem('fa_session_token');
    sessionStorage.removeItem('fa_active_user');
    currentUser = null;

    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      try { supabaseClient.auth.signOut(); } catch (e) {}
    }

    const pInp = document.getElementById('gate-password');
    if (pInp) pInp.value = '';

    showLoginGate();
    showToast('تم تسجيل الخروج وقفل المنظومة بنجاح.', 'info');
  }

  function toggleUserDropdown(e) {
    if (e) e.stopPropagation();
    const dd = document.getElementById('user-dropdown-menu');
    if (!dd) return;
    dd.classList.toggle('show');
  }

  // Close dropdown when clicking outside
  document.addEventListener('click', (e) => {
    const dd = document.getElementById('user-dropdown-menu');
    if (dd && dd.classList.contains('show')) {
      if (!e.target.closest('#user-profile-wrapper')) {
        dd.classList.remove('show');
      }
    }
  });

  function applyUserPermissions(user) {
    if (!user) {
      if (isUserAuthenticated()) {
        user = getActiveSessionUser();
      } else {
        showLoginGate();
        return;
      }
    }
    currentUser = user;

    const roleInfo = ROLES_CONFIG[user.role] || ROLES_CONFIG.viewer;

    // 1. Update Header UI
    const nameEl = document.getElementById('header-user-name');
    const roleEl = document.getElementById('header-user-role');
    const avatarEl = document.getElementById('header-user-avatar');

    if (nameEl) nameEl.innerText = user.name;
    if (roleEl) {
      roleEl.innerHTML = `${roleInfo.badgeLabel} <i class="fa-solid fa-angle-down" style="font-size: 0.65rem;"></i>`;
      roleEl.style.color = roleInfo.color;
    }
    if (avatarEl) {
      const parts = (user.name || 'User').split(' ');
      const initials = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase();
      avatarEl.innerText = initials;
    }

    // 2. Update Dropdown Header UI
    const ddName = document.getElementById('dd-user-name');
    const ddEmail = document.getElementById('dd-user-email');
    const ddAvatar = document.getElementById('dd-user-avatar');
    const ddBadge = document.getElementById('dd-user-role-badge');
    const ddBranchBox = document.getElementById('dd-branch-restriction-box');
    const ddBranchName = document.getElementById('dd-branch-name');

    if (ddName) ddName.innerText = user.name;
    if (ddEmail) ddEmail.innerText = user.email || (user.username ? user.username + '@platform.com' : '');
    if (ddAvatar && avatarEl) ddAvatar.innerText = avatarEl.innerText;
    if (ddBadge) {
      ddBadge.className = `role-badge ${roleInfo.badgeClass}`;
      ddBadge.innerHTML = `<i class="fa-solid ${roleInfo.icon}"></i> <span>${roleInfo.name}</span>`;
    }

    if (user.allowedBranch) {
      if (ddBranchBox) ddBranchBox.style.display = 'block';
      if (ddBranchName) ddBranchName.innerText = user.allowedBranch;
    } else {
      if (ddBranchBox) ddBranchBox.style.display = 'none';
    }

    // Update Persona Switcher Buttons Highlight (Only active for Admin)
    ['admin', 'auditor', 'operations', 'viewer'].forEach(r => {
      const b = document.getElementById(`btn-persona-${r}`);
      if (b) {
        const isCurrent = user.role === r;
        b.classList.toggle('active', isCurrent);
        const check = b.querySelector('.check-mark');
        if (check) check.style.display = isCurrent ? 'inline-block' : 'none';
      }
    });

    // 3. Control Sidebar Navigation Visibility
    document.querySelectorAll('[data-section-name]').forEach(li => {
      const sName = li.getAttribute('data-section-name');
      const isAllowed = roleInfo.allowedSections.includes(sName);
      li.style.display = isAllowed ? 'block' : 'none';
    });

    // Control User Management Sidebar Link (only admin)
    const usersSideLink = document.getElementById('sidebar-item-users');
    if (usersSideLink) {
      usersSideLink.style.display = (user.role === 'admin') ? 'block' : 'none';
    }
    const ddLinkUsers = document.getElementById('dd-link-users');
    if (ddLinkUsers) {
      ddLinkUsers.style.display = (user.role === 'admin') ? 'flex' : 'none';
    }

    // 4. Control Toolbar & Quick Action Buttons
    const btnUploadDaily = document.getElementById('btn-upload-daily');
    if (btnUploadDaily) btnUploadDaily.style.display = roleInfo.canUploadDaily ? 'inline-flex' : 'none';

    const btnUploadFleet = document.getElementById('btn-upload-fleet');
    if (btnUploadFleet) btnUploadFleet.style.display = roleInfo.canUploadFleet ? 'inline-flex' : 'none';

    const btnSaveSb = document.getElementById('btn-save-supabase');
    if (btnSaveSb) btnSaveSb.style.display = roleInfo.canSaveCloud ? 'inline-flex' : 'none';

    const btnPdf = document.getElementById('btn-pdf-closing');
    if (btnPdf) btnPdf.style.display = roleInfo.canExportPDF ? 'inline-flex' : 'none';

    const sbPill = document.getElementById('supabase-pill');
    if (sbPill) sbPill.style.display = (user.role === 'admin') ? 'inline-flex' : 'none';

    // 5. Branch Restriction Handling
    const branchFilter = document.getElementById('filter-branch');
    if (branchFilter && user.allowedBranch) {
      branchFilter.value = user.allowedBranch;
      branchFilter.disabled = true;
      if (typeof applyGlobalFilters === 'function') {
        applyGlobalFilters();
      }
    } else if (branchFilter) {
      branchFilter.disabled = false;
    }

    // 6. Check Active Section Validity
    if (typeof currentActiveTab !== 'undefined' && !roleInfo.allowedSections.includes(currentActiveTab)) {
      const fallback = (user.role === 'operations') ? 'fleet' : 'dashboard';
      switchSection(fallback);
    }

    // Refresh Users Management Table if section is open
    renderUsersManagementView();if(typeof refreshDataHub==='function')refreshDataHub(); // 2C: تحديث بطاقات مركز البيانات عند تبديل الدور
  }

  function canUserAccessSection(section) {
    if (!isUserAuthenticated() || !currentUser) return false;
    const roleInfo = ROLES_CONFIG[currentUser.role] || ROLES_CONFIG.viewer;
    return roleInfo.allowedSections.includes(section);
  }

  function switchUserPersona(roleKey, branch) {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast('⛔ عذراً، محاكاة وتبديل الأدوار متاح فقط للمدير التنفيذي (Admin).', 'error');
      toggleUserDropdown();
      return;
    }

    const roleMatch = currentUsersList.find(u => u.role === roleKey && (!branch || u.allowedBranch === branch));
    let targetUser = roleMatch;

    if (!targetUser) {
      targetUser = {
        id: 'usr-' + Date.now(),
        name: roleKey === 'admin' ? 'محمود حسن (المدير التنفيذي)' :
              roleKey === 'auditor' ? 'سارة الغامدي (المدير المالي)' :
              roleKey === 'operations' ? 'خالد العتيبي (مدير التشغيل)' : 'فهد الشمري (مشرف فرع)',
        username: roleKey,
        email: `${roleKey}@platform.com`,
        password: `${roleKey}123456`,
        role: roleKey,
        allowedBranch: branch || (roleKey === 'viewer' ? 'فرع الرياض' : null),
        isActive: true
      };
      currentUsersList.push(targetUser);
      localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    }

    loginSuccess(targetUser, true);
    const roleInfo = ROLES_CONFIG[roleKey];
    showToast(`تم التبديل بنجاح إلى: ${roleInfo.name} ${targetUser.allowedBranch ? '(' + targetUser.allowedBranch + ')' : ''}`, 'success');
    toggleUserDropdown();
  }

  function renderUsersManagementView() {
    const tbody = document.getElementById('users-management-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    // Update KPI counts
    const kTotal = document.getElementById('kpi-total-users');
    const kAdmin = document.getElementById('kpi-admin-users');
    const kAuditor = document.getElementById('kpi-auditor-users');
    const kOps = document.getElementById('kpi-ops-users');

    if (kTotal) kTotal.innerText = currentUsersList.length;
    if (kAdmin) kAdmin.innerText = currentUsersList.filter(u => u.role === 'admin').length;
    if (kAuditor) kAuditor.innerText = currentUsersList.filter(u => u.role === 'auditor').length;
    if (kOps) kOps.innerText = currentUsersList.filter(u => u.role === 'operations' || u.role === 'viewer').length;

    currentUsersList.forEach(u => {
      const rInfo = ROLES_CONFIG[u.role] || ROLES_CONFIG.viewer;
      const isCurrent = currentUser && currentUser.id === u.id;
      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #f1f5f9';
      tr.style.background = isCurrent ? '#f0fdf4' : 'transparent';

      tr.innerHTML = `
        <td style="padding: 10px; font-weight: 700; color: #0f172a;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <div style="width: 28px; height: 28px; border-radius: 50%; background: ${rInfo.color}; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 800;">
              ${(u.name || 'U').slice(0, 1)}
            </div>
            <div>
              <div>${u.name}</div>
              <div style="font-size: 0.7rem; color: #64748b; font-weight: 400;">يوزر: <code style="color:#0284c7;">${u.username || u.email.split('@')[0]}</code></div>
            </div>
            ${isCurrent ? '<span style="font-size: 0.68rem; background: #10b981; color: #fff; padding: 2px 6px; border-radius: 10px; margin-right: 4px;">نشط حالياً</span>' : ''}
          </div>
        </td>
        <td style="padding: 10px; color: #64748b; direction: ltr; text-align: right;">${u.email}</td>
        <td style="padding: 10px; text-align: center;">
          <span class="role-badge ${rInfo.badgeClass}">
            <i class="fa-solid ${rInfo.icon}"></i> ${rInfo.name}
          </span>
        </td>
        <td style="padding: 10px; text-align: center;">
          ${u.allowedBranch ? `<span style="background: #fef3c7; color: #92400e; padding: 3px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 700;"><i class="fa-solid fa-location-dot"></i> ${u.allowedBranch}</span>` : '<span style="color: #94a3b8; font-size: 0.75rem;">جميع الفروع</span>'}
        </td>
        <td style="padding: 10px; text-align: center;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
            ${!isCurrent ? `
            <button class="btn-outline-white" style="padding: 4px 8px; font-size: 0.72rem; color: #0284c7; border-color: #cbd5e1;" onclick="loginSuccess(currentUsersList.find(x => x.id === '${u.id}'), true); showToast('تم التبديل إلى المستخدم: ${u.name}', 'info');">
              <i class="fa-solid fa-user-check"></i> دخول به
            </button>
            <button class="btn-outline-white" style="padding: 4px 8px; font-size: 0.72rem; color: #ef4444; border-color: #fee2e2;" onclick="deleteUser('${u.id}')">
              <i class="fa-solid fa-trash"></i>
            </button>` : '<span style="font-size:0.75rem;color:#10b981;font-weight:700;">الحساب النشط</span>'}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  function toggleBranchInputOnRole(roleVal) {
    const grp = document.getElementById('new-user-branch-group');
    if (!grp) return;
    grp.style.display = (roleVal === 'viewer') ? 'block' : 'none';
  }

  function handleCreateUserForm(e) {
    e.preventDefault();
    const name = document.getElementById('new-user-fullname').value.trim();
    const username = (document.getElementById('new-user-username')?.value || '').trim() || name.split(' ')[0].toLowerCase();
    const email = document.getElementById('new-user-email').value.trim();
    const password = (document.getElementById('new-user-password')?.value || '').trim() || '123456';
    const role = document.getElementById('new-user-role').value;
    const branch = document.getElementById('new-user-branch').value.trim() || null;

    if (!name || !email) {
      showToast('الرجاء إدخال الاسم والبريد الإلكتروني بشكل صحيح.', 'error');
      return;
    }

    if (currentUsersList.some(u => (u.email && u.email.toLowerCase() === email.toLowerCase()) || (u.username && u.username.toLowerCase() === username.toLowerCase()))) {
      showToast('البريد الإلكتروني أو اسم المستخدم مسجل بالفعل.', 'error');
      return;
    }

    const newUser = {
      id: 'usr-' + Date.now(),
      name,
      username,
      email,
      password,
      role,
      allowedBranch: branch,
      isActive: true
    };

    currentUsersList.push(newUser);
    localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    renderUsersManagementView();
    showToast(`تم بنجاح إضافة المستخدم: ${name} وتعيين صلاحية ${ROLES_CONFIG[role].name}`, 'success');

    // Reset form
    document.getElementById('new-user-fullname').value = '';
    if (document.getElementById('new-user-username')) document.getElementById('new-user-username').value = '';
    document.getElementById('new-user-email').value = '';
    if (document.getElementById('new-user-password')) document.getElementById('new-user-password').value = '';
    document.getElementById('new-user-branch').value = '';
  }

  function deleteUser(userId) {
    if (currentUser && currentUser.id === userId) {
      showToast('لا يمكنك حذف المستخدم النشط حالياً.', 'error');
      return;
    }
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم؟')) return;

    currentUsersList = currentUsersList.filter(u => u.id !== userId);
    localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    renderUsersManagementView();
    showToast('تم حذف المستخدم بنجاح.', 'success');
  }

  async function syncUsersFromSupabase() {
    if (!supabaseClient) {
      showToast('قم بربط Supabase أولاً لجلب المستخدمين المسجلين في السحابة.', 'info');
      openSupabaseModal();
      return;
    }

    try {
      showToast('جاري مزامنة المستخدمين من جدول user_profiles في Supabase...', 'info');
      const { data, error } = await supabaseClient.from('user_profiles').select('*');
      if (error) throw error;

      if (data && data.length > 0) {
        data.forEach(sbUser => {
          const existing = currentUsersList.find(u => u.email === sbUser.email);
          if (existing) {
            existing.role = sbUser.role || existing.role;
            existing.allowedBranch = sbUser.allowed_branch;
          } else {
            currentUsersList.push({
              id: sbUser.id,
              name: sbUser.full_name || sbUser.email,
              username: (sbUser.email || '').split('@')[0],
              email: sbUser.email,
              password: 'user123456',
              role: sbUser.role || 'viewer',
              allowedBranch: sbUser.allowed_branch,
              isActive: sbUser.is_active !== false
            });
          }
        });
        localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
        renderUsersManagementView();
        showToast(`تمت المزامنة بنجاح! تم تحديث ${data.length} مستخدم من السحابة.`, 'success');
      } else {
        showToast('جدول user_profiles متصل ولكن لا يحتوي على مستخدمين مسجلين بعد.', 'info');
      }
    } catch (err) {
      console.error(err);
      showToast(`فشلت المزامنة مع Supabase: ${err.message}`, 'error');
    }
  }

  // Auth Modal Handlers
  function openAuthModal(tab = 'login') {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;
    switchAuthTab(tab);
    modal.style.display = 'flex';
  }

  function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) modal.style.display = 'none';
  }

  function closeAuthModalOnOverlay(e) {
    if (e.target.id === 'auth-modal') closeAuthModal();
  }

  function switchAuthTab(tab) {
    const btnL = document.getElementById('auth-tab-login');
    const btnR = document.getElementById('auth-tab-register');
    const formL = document.getElementById('auth-login-form');
    const formR = document.getElementById('auth-register-form');
    const title = document.getElementById('auth-modal-title');

    if (tab === 'login') {
      if (btnL) { btnL.className = 'btn-glow'; }
      if (btnR) { btnR.className = 'btn-outline-white'; btnR.style.color = '#475569'; }
      if (formL) formL.style.display = 'flex';
      if (formR) formR.style.display = 'none';
      if (title) title.innerText = 'تسجيل الدخول إلى المنظومة';
    } else {
      if (btnR) { btnR.className = 'btn-glow'; btnR.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)'; }
      if (btnL) { btnL.className = 'btn-outline-white'; btnL.style.color = '#475569'; }
      if (formL) formL.style.display = 'none';
      if (formR) formR.style.display = 'flex';
      if (title) title.innerText = 'إنشاء حساب جديد في المنظومة';
    }
  }

  async function handleAuthLogin(e) {
    e.preventDefault();
    const email = document.getElementById('auth-login-email').value.trim();
    const password = document.getElementById('auth-login-password').value.trim();
    const status = document.getElementById('auth-login-status');

    status.style.display = 'block';
    status.style.color = '#0284c7';
    status.innerText = '⏳ جاري تسجيل الدخول...';

    // 1. If Supabase is connected, try real Supabase Auth
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;

        // Fetch user profile from database
        const { data: profile } = await supabaseClient.from('user_profiles').select('*').eq('id', data.user.id).single();
        const role = (profile && profile.role) ? profile.role : (data.user.user_metadata?.role || 'admin');
        const allowedBranch = profile ? profile.allowed_branch : null;

        const authenticatedUser = {
          id: data.user.id,
          name: profile?.full_name || data.user.user_metadata?.full_name || email.split('@')[0],
          username: email.split('@')[0],
          email: data.user.email,
          password: password,
          role: role,
          allowedBranch: allowedBranch,
          isActive: true,
          isSupabaseAuth: true
        };

        const existingIdx = currentUsersList.findIndex(u => u.email.toLowerCase() === authenticatedUser.email.toLowerCase());
        if (existingIdx >= 0) {
          currentUsersList[existingIdx] = authenticatedUser;
        } else {
          currentUsersList.push(authenticatedUser);
        }
        loginSuccess(authenticatedUser, true);
        status.style.color = '#10b981';
        status.innerText = '✅ تم تسجيل الدخول بنجاح عبر Supabase!';
        setTimeout(() => closeAuthModal(), 1000);
        return;
      } catch (sbErr) {
        console.warn('Supabase auth failed or user not on cloud, trying local accounts:', sbErr);
      }
    }

    // 2. Local accounts match WITH password verification
    const found = currentUsersList.find(u =>
      (u.email && u.email.toLowerCase() === email.toLowerCase()) ||
      (u.username && u.username.toLowerCase() === email.toLowerCase())
    );

    if (found && found.password === password) {
      loginSuccess(found, true);
      status.style.color = '#10b981';
      status.innerText = '✅ تم تسجيل الدخول بنجاح!';
      setTimeout(() => closeAuthModal(), 900);
    } else {
      status.style.color = '#ef4444';
      status.innerText = '⚠️ اسم المستخدم أو كلمة المرور غير صحيحة.';
    }
  }

  async function handleAuthRegister(e) {
    e.preventDefault();
    const name = document.getElementById('auth-reg-name').value.trim();
    const email = document.getElementById('auth-reg-email').value.trim();
    const password = document.getElementById('auth-reg-password').value.trim();
    const role = document.getElementById('auth-reg-role').value;
    const status = document.getElementById('auth-reg-status');

    status.style.display = 'block';
    status.style.color = '#0284c7';
    status.innerText = '⏳ جاري إنشاء الحساب...';

    // 1. If Supabase is connected, register with Supabase Auth
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name, role: role }
          }
        });
        if (error) throw error;

        // Try creating profile row
        if (data.user) {
          await supabaseClient.from('user_profiles').upsert({
            id: data.user.id,
            email: email,
            full_name: name,
            role: role
          });
        }
      } catch (err) {
        console.warn('Supabase register error:', err);
      }
    }

    // Local profile registration
    const newUser = {
      id: 'usr-' + Date.now(),
      name,
      username: email.split('@')[0].toLowerCase(),
      email,
      password,
      role,
      allowedBranch: null,
      isActive: true
    };
    currentUsersList.push(newUser);
    localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    loginSuccess(newUser, true);

    status.style.color = '#10b981';
    status.innerText = '✅ تم إنشاء الحساب بنجاح وتفعيله!';
    setTimeout(() => closeAuthModal(), 1000);
  }


  // ======== تجميع بنية المعلومات — المرحلة 2A: مجموعات الأقسام والتبويبات الفرعية ========
// SECTION_GROUPS: كل مجموعة لها قسم مركز (hub) وأقسام فرعية. الأقسام المفردة
// (dashboard, fleet, data-hub) ليست هنا لأنها بلا تبويبات فرعية.
const SECTION_GROUPS = {
  operations: { label: 'العمليات', icon: 'fa-list-check', children: [
    { id: 'table', label: 'سجل العمليات', icon: 'fa-table-list' },
    { id: 'contracts', label: 'تحليل العقود', icon: 'fa-file-contract' }
  ] },
  analytics: { label: 'التحليلات', icon: 'fa-chart-line', children: [
    { id: 'comparisons', label: 'المقارنات الزمنية', icon: 'fa-scale-balanced' },
    { id: 'branches', label: 'مقارنة الفروع', icon: 'fa-building' },
    { id: 'branch-evolution', label: 'تطور الفرع', icon: 'fa-chart-line' },
    { id: 'forecast', label: 'التوقعات المالية', icon: 'fa-wand-magic-sparkles' },
    { id: 'opportunity', label: 'تكلفة الفرصة البديلة', icon: 'fa-lightbulb' }
  ] },
  finance: { label: 'المالية والتقارير', icon: 'fa-scale-balanced', children: [
    { id: 'trial-balance', label: 'ميزان المراجعة', icon: 'fa-scale-balanced' },
    { id: 'reports', label: 'التقارير المالية', icon: 'fa-chart-column' },
    { id: 'exec-report', label: 'التقرير التنفيذي الشامل', icon: 'fa-crown' },
    { id: 'revenue', label: 'الإيرادات', icon: 'fa-chart-line' },
    { id: 'expense', label: 'المصروفات', icon: 'fa-wallet' },
    { id: 'cashflow', label: 'التدفقات النقدية', icon: 'fa-arrow-right-arrow-left' },
    { id: 'debts', label: 'المديونيات', icon: 'fa-users-gear' },
    { id: 'discounts', label: 'تدقيق الخصومات', icon: 'fa-tags' }
  ] },
  admin: { label: 'الإدارة', icon: 'fa-user-shield', children: [
    { id: 'users', label: 'إدارة المستخدمين والصلاحيات', icon: 'fa-user-shield' },
    { id: 'settings', label: 'الإعدادات', icon: 'fa-gear' },
    { id: 'help', label: 'المساعدة', icon: 'fa-circle-question' }
  ] }
};
// خريطة القسم ← مجموعته (تشمل المركز نفسه).
const SECTION_GROUP_OF = { 'operations': 'operations', 'table': 'operations', 'contracts': 'operations', 'analytics': 'analytics', 'comparisons': 'analytics', 'branches': 'analytics', 'branch-evolution': 'analytics', 'forecast': 'analytics', 'opportunity': 'analytics', 'risk': 'analytics', 'finance': 'finance', 'trial-balance': 'finance', 'reports': 'finance', 'exec-report': 'finance', 'revenue': 'finance', 'expense': 'finance', 'cashflow': 'finance', 'debts': 'finance', 'discounts': 'finance', 'admin': 'admin', 'users': 'admin', 'settings': 'admin', 'help': 'admin' };
function roleCan(cap) {
  try {
    if (!currentUser) return false;
    const r = ROLES_CONFIG[currentUser.role] || ROLES_CONFIG.viewer;
    return !!r[cap];
  } catch (e) { return false; }
}
function ensureGroupSubTabs(section) {
  try {
    const groupId = SECTION_GROUP_OF[section];
    if (!groupId) return;
    const group = SECTION_GROUPS[groupId];
    if (!group) return;
    const host = document.getElementById('section-' + section);
    if (!host) return;
    let bar = host.querySelector('.group-subtabs');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'group-subtabs';
      const tabs = [{ id: groupId, label: 'نظرة عامة', icon: group.icon }].concat(group.children);
      tabs.forEach(function (t) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'group-subtab';
        b.dataset.section = t.id;
        b.innerHTML = '<i class="fa-solid ' + t.icon + '"></i><span>' + t.label + '</span>';
        b.addEventListener('click', function () { switchSection(t.id); });
        bar.appendChild(b);
      });
      host.insertBefore(bar, host.firstChild);
    }
    bar.querySelectorAll('.group-subtab').forEach(function (b) {
      const target = b.dataset.section;
      b.classList.toggle('active', target === section);
      b.style.display = (typeof canUserAccessSection === 'function' && canUserAccessSection(target)) ? '' : 'none';
    });
  } catch (e) { /* التبويبات الفرعية تحسين تدريجي؛ لا تكسر التنقل أبداً */ }
}
function refreshDataHub() {
  try {
    const daily = document.getElementById('hub-card-daily');
    if (daily) daily.style.display = roleCan('canUploadDaily') ? '' : 'none';
    const fleet = document.getElementById('hub-card-fleet');
    if (fleet) fleet.style.display = roleCan('canUploadFleet') ? '' : 'none';
    const tb = document.getElementById('hub-card-tb');
    if (tb) tb.style.display = (typeof canUserAccessSection === 'function' && canUserAccessSection('trial-balance')) ? '' : 'none';
    const badge = document.getElementById('gf-status-badge');
    const status = document.getElementById('data-hub-archive-status');
    if (status) status.textContent = badge ? (badge.textContent || '—') : '—';
    if (typeof populateDeleteMonthOptions === 'function') populateDeleteMonthOptions();
    /* إعادة عكس حالة الأرشيف بعد تحميله: شارة الأرشيف تتحدث بشكل غير متزامن عند فتح الصفحة */
    setTimeout(function () {
      try {
        var b2 = document.getElementById('gf-status-badge');
        var s2 = document.getElementById('data-hub-archive-status');
        if (s2 && b2 && b2.textContent) s2.textContent = b2.textContent;
      } catch (e2) {}
    }, 2500);
  } catch (e) {}
}

function switchSection(section, element) {
    if (!isUserAuthenticated()) {
      showLoginGate();
      return;
    }
    if (!canUserAccessSection(section)) {
      showToast('⛔ عذراً، حسابك لا يملك صلاحية الوصول إلى هذا القسم.', 'error');
      return;
    }
    const alreadyActive = currentActiveTab === section && document.getElementById('section-' + section)?.style.display !== 'none';
    if (alreadyActive && !element) return;
    document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
    if (element) {
      element.classList.add('active');
    } else {
      const targetSideItem = document.querySelector(`.sidebar-item[onclick*="'${section}'"]`) || document.querySelector(`.sidebar-item[onclick*='"${section}"']`);
      if (targetSideItem) targetSideItem.classList.add('active');
    }
    const groupId = SECTION_GROUP_OF[section];
  if (groupId && groupId !== section) {
    const groupItem = document.querySelector(`.sidebar-item[onclick*="'${groupId}'"]`);
    if (groupItem) groupItem.classList.add('active');
  }
  document.body.classList.remove('sidebar-open');
    try { history.replaceState(null, '', '#/' + section); } catch (e) { try { location.hash = '/' + section; } catch (err) {} }
    currentActiveTab = section;

    const ids = [
      'section-dashboard',
      'section-trial-balance',
      'section-comparisons',
      'section-forecast',
      'section-opportunity',
      'section-branches',
      'section-branch-evolution',
      'section-contracts',
      'section-fleet',
      'section-reports',
      'section-revenue',
      'section-expense',
      'section-cashflow',
      'section-debts',
      'section-discounts',
      'section-table',
      'section-settings',
      'section-help',
      'section-users', 'section-exec-report', 'section-operations', 'section-analytics', 'section-risk', 'section-finance', 'section-data-hub', 'section-admin'
    ];

    // الاحتفاظ بعناصر الأقسام: نخفي القسم السابق فقط بدل إعادة فحص DOM الكبير كاملًا.
    let sectionElements = window.__sectionElements;
    if (!sectionElements) {
      sectionElements = window.__sectionElements = ids.map(id => document.getElementById(id)).filter(Boolean);
      sectionElements.forEach(el => { if (el.id !== 'section-' + section) el.style.display = 'none'; });
    }

    const setHero = (t, s) => {
      const ht = document.getElementById('hero-title');
      const hs = document.getElementById('hero-subtitle');
      if (ht) ht.innerText = t;
      if (hs) hs.innerText = s;
    };

    // Hero Banner visibility: Trial Balance is completely independent
    const heroBanner = document.querySelector('.hero-banner');
    if (section === 'trial-balance') {
      if (heroBanner) heroBanner.style.display = 'none';
    } else {
      if (heroBanner) heroBanner.style.display = 'flex';
    }

    // عرض القسم فورًا مع إعادة تشغيل حركة دخول خفيفة عند كل انتقال
    const targetSectionEl = document.getElementById('section-' + section);
    if (targetSectionEl) {
      const previousSectionEl = window.__activeSectionElement;
      if (previousSectionEl && previousSectionEl !== targetSectionEl) previousSectionEl.style.display = 'none';
      targetSectionEl.classList.remove('section-enter');
      targetSectionEl.style.display = (section === 'dashboard') ? 'block' : 'flex';
      void targetSectionEl.offsetWidth;
      targetSectionEl.classList.add('section-enter');
      window.__activeSectionElement = targetSectionEl;
    }
        ensureGroupSubTabs(section);
      if (section === 'data-hub') refreshDataHub();
    window.scrollTo(0, 0);

    if(section==='exec-report')setHero('التقرير التنفيذي الشامل','نظرة تنفيذية شاملة على الأداء المالي والتشغيلي');
    if (section === 'risk') setHero('مركز المخاطر المالية','إنذار مبكر لمخاطر السيولة وتركيز الإيرادات وجودة البيانات');
    if (section === 'operations') { setHero('العمليات', 'سجل العمليات اليومية وتحليل العقود في مكان واحد'); } else if (section === 'analytics') { setHero('التحليلات', 'المقارنات ومقارنة الفروع وتطور الفرع والتوقعات والفرصة البديلة'); } else if (section === 'finance') { setHero('المالية والتقارير', 'ميزان المراجعة والتقارير المالية والمديونيات والخصومات والتقرير التنفيذي'); } else if (section === 'data-hub') { setHero('مركز البيانات والرفع', 'رفع شيتات العمليات والأسطول وميزان المراجعة ومتابعة الأرشيف التراكمي'); } else if (section === 'admin') { setHero('الإدارة', 'إدارة المستخدمين والصلاحيات وإعدادات المنصة والمساعدة'); } else if (section === 'branch-evolution') {
      setHero('مسار وتطور أداء الفرع عبر الزمن (Branch Evolution)', 'تتبع منحنى نمو الفرع يوماً بيوم أو شهراً بشهر مع نسب التغير والكاش والعقود');
    } else if (section === 'trial-balance') {
      setHero('التحليل المالي الاستراتيجي لميزان المراجعة', 'تشخيص شامل للوضع المالي وهيكل الديون والسيولة والتنبؤ المستقبلي');
    } else if (section === 'users') {
      setHero('إدارة المستخدمين والصلاحيات والوصول الأمني', 'التحكم في أدوار الفريق، تقييد صلاحيات الفروع، وحوكمة العمليات المالية');
    } else if (section === 'fleet') {
      setHero('منظومة أسطول سيارات الشركة والأسعار اليومية', 'متابعة كفاءة التشغيل، الفارق بين الإيجار المستهدف والمحصل الفعلي، والسيارات المتوقفة (Idle Fleet)');
    } else if (section === 'dashboard') {
      setHero('منصة الذكاء المالي والقرارات التنفيذية', 'نظرة شاملة وفورية على العمليات، التدفقات النقدية، ومؤشرات الأداء');
    } else if (section === 'comparisons') {
      setHero('المقارنات الزمنية وأداء الفترات (Time-Series Comparisons)', 'مقارنة أداء اليوم بالأمس (DoD)، والأسبوع السابق (WoW)، ومزيج السداد');
    } else if (section === 'forecast') {
      setHero('التوقعات المالية والذكاء التنبؤي (Predictive Analytics)', 'توقع إيرادات الشهر، واستمرار تمديدات العقود، ومحاكي السيناريوهات الذكي');
    } else if (section === 'opportunity') {
      setHero('Opportunity Cost & Idle Revenue Analytics', 'Simulating potential revenue by activating idle vehicles and maximizing fleet utilization');
    } else if (section === 'branches') {
      setHero('مقارنة وترتيب أداء الفروع ومؤشر الزخم', 'تحليل الفروع الصاعدة والنازلة، ونسب المساهمة المالية، وبطاقة الفرع 360°');
    } else if (section === 'contracts') {
      setHero('تقرير دورة حياة العقود والتشغيل', 'تحليل تفصيلي: العقود المفتوحة جديداً، عقود التمديد، والعقود المغلقة والمصفاة');
    } else if (section === 'reports') {
      setHero('قائمة الدخل والأداء المالي التشغيلي (P&L)', 'تقرير الإيرادات والمصروفات وصافي الربح التشغيلي المعتمد ومحضر الإقفال');
    } else if (section === 'revenue') {
      setHero('تحليل مصادر وتدفق الإيرادات', 'تحليل تفصيلي: تمديد العقود، العقود الجديدة، تسويات العقود، والتحصيلات الكبرى');
    } else if (section === 'expense') {
      setHero('تحليل المصروفات والتدفقات الخارجة', 'تدقيق مبالغ الاستردادات المصروفة للعملاء، وسندات الخصم، ومصروفات التشغيل');
    } else if (section === 'cashflow') {
      setHero('حركة التدفقات النقدية والسيولة والصناديق', 'تدقيق حركة الكاش المقبوض، المودع للمشرفين، وأرصدة البنوك والشبكة');
    } else if (section === 'debts') {
      setHero('تحليل المديونيات وقضايا التنفيذ القضائي', 'متابعة المبالغ المحصلة عبر محاكم التنفيذ، والعقود المحولة للمديونيات');
    } else if (section === 'discounts') {
      setHero('تدقيق الخصومات والفاقد المالي', 'كشف الخصومات الاستثنائية، سقف الصلاحيات لكل موظف، وحماية أرباح الشركة');
    } else if (section === 'table') {
      setHero('سجل العمليات والتحصيلات اليومية المباشرة', 'جدول الحركات المالية التفصيلي مع محرك البحث والتصفية والتصدير');
    } else if (section === 'settings') {
      setHero('إعدادات المنصة وقاعدة البيانات', 'إدارة المظهر والوضع الليلي، والربط السحابي مع Supabase');
    } else if (section === 'help') {
      setHero('دليل ومساعدة المنصة', 'شرح سريع لكيفية استخدام التحليلات المالية ورفع الشيت اليومي');
    }

    const resizeVisibleCharts = () => {
      try {
        if (typeof Chart !== 'undefined' && Chart.instances && targetSectionEl) {
          Object.values(Chart.instances).forEach(inst => {
            if (inst && inst.canvas && targetSectionEl.contains(inst.canvas)) {
              inst.resize();
            }
          });
        }
      } catch (e) {}
    };

    // CHECK CACHE: If this view was already rendered for the current data version, resize visible charts & return!
    if (window.__tabRenderCache && window.__currentDatasetVersion !== undefined && window.__tabRenderCache[section] === window.__currentDatasetVersion) {
      requestAnimationFrame(resizeVisibleCharts);
      return;
    }

    // تأجيل الرسم الثقيل إلى ما بعد أول paint، مع إلغاء أي طلب قديم عند النقر السريع.
    const renderToken = (window.__tabRenderToken || 0) + 1;
    window.__tabRenderToken = renderToken;
    requestAnimationFrame(() => setTimeout(() => {
      if (renderToken !== window.__tabRenderToken || currentActiveTab !== section) return;
      try {
        if (section === 'branch-evolution') {
          renderBranchEvolutionView();
        } else if (section === 'trial-balance') {
          if (typeof renderTrialBalanceView === 'function') renderTrialBalanceView();
        } else if (section === 'users') {
          renderUsersManagementView();
        } else if (section === 'fleet') {
          renderFleetView();
        } else if (section === 'comparisons') {
          renderComparisonsView();
        } else if (section === 'forecast') {
          renderForecastView();
        } else if (section === 'opportunity') {
          renderOpportunityView();
        } else if (section === 'branches') {
          renderBranchesView();
        } else if (section === 'contracts') {
          renderContractsView();
        } else if (section === 'reports') {
          renderPnlView(getActiveDataset());
        } else if (section === 'revenue') {
          renderRevenueView(getActiveDataset());
        } else if (section === 'expense') {
          renderExpenseView(getActiveDataset());
        } else if (section === 'cashflow') {
          renderCashflowView(getActiveDataset());
        } else if (section === 'debts') {
          renderDebtsView(getActiveDataset());
        } else if (section === 'discounts') {
          renderDiscountsAuditView(getActiveDataset());
        } else if (section === 'table') {
          renderTable(currentFilteredData && currentFilteredData.length ? currentFilteredData : globalData);
        }

        if (window.__tabRenderCache && window.__currentDatasetVersion !== undefined) {
          window.__tabRenderCache[section] = window.__currentDatasetVersion;
        }
        requestAnimationFrame(resizeVisibleCharts);
      } catch (err) {
        console.warn(`Error rendering tab ${section}:`, err);
      }
    }, 0));
  }


  // ===================== CTRL+K COMMAND PALETTE & COLLAPSIBLE FILTERS =====================
  const CMD_PALETTE_ITEMS = [
    { id: 'dashboard', title: 'لوحة المؤشرات الرئيسية', sub: 'نظرة تنفيذية عامة', icon: 'fa-gauge-high', color: '#0284c7' },
    { id: 'branch-evolution', title: 'مسار وتطور الفرع عبر الزمن', sub: 'نمو الإيرادات والمصروفات يومياً وشهرياً', icon: 'fa-chart-line', color: '#0ea5e9' },
    { id: 'fleet', title: 'أسطول السيارات والوثائق', sub: 'الفحص، الرخص، التأمين، والأسعار', icon: 'fa-car', color: '#10b981' },
    { id: 'branches', title: 'مقارنة وترتيب الفروع', sub: 'بطاقة الفرع 360 ومؤشر الزخم', icon: 'fa-building', color: '#6366f1' },
    { id: 'contracts', title: 'دورة حياة العقود', sub: 'جديد، تمديد، وتصفية', icon: 'fa-file-signature', color: '#f59e0b' },
    { id: 'comparisons', title: 'المقارنات الزمنية (DoD / WoW)', sub: 'مقارنة الفترات ومزيج السداد', icon: 'fa-code-compare', color: '#8b5cf6' },
    { id: 'forecast', title: 'التوقعات المالية الذكية', sub: 'محاكي السيناريوهات والتنبؤ', icon: 'fa-wand-magic-sparkles', color: '#ec4899' },
    { id: 'trial-balance', title: 'ميزان المراجعة والتحليل الاستراتيجي', sub: 'السيولة والديون والربحية', icon: 'fa-scale-balanced', color: '#14b8a6' },
    { id: 'reports', title: 'قائمة الدخل (P&L)', sub: 'الإيرادات والمصروفات وصافي الربح', icon: 'fa-file-invoice-dollar', color: '#059669' },
    { id: 'cashflow', title: 'التدفقات النقدية والصناديق', sub: 'الكاش والمشرفين والشبكة', icon: 'fa-money-bill-wave', color: '#d97706' },
    { id: 'table', title: 'سجل العمليات المباشرة', sub: 'الجدول التفصيلي للحركات', icon: 'fa-table', color: '#475569' },
    { id: '__stethoscope__', title: 'سماعة الطبيب 🩺 (تشخيص النظام)', sub: 'فحص الملفات والذاكرة والأخطاء', icon: 'fa-stethoscope', color: '#0284c7' }
  ];

  function openCommandPalette() {
    const modal = document.getElementById('cmd-palette-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    const inp = document.getElementById('cmd-palette-input');
    if (inp) {
      inp.value = '';
      renderCommandPaletteList('');
      setTimeout(() => inp.focus(), 40);
    }
  }
  window.openCommandPalette = openCommandPalette;

  function closeCommandPalette() {
    const modal = document.getElementById('cmd-palette-modal');
    if (modal) modal.style.display = 'none';
  }
  window.closeCommandPalette = closeCommandPalette;

  function renderCommandPaletteList(query) {
    const listEl = document.getElementById('cmd-palette-list');
    if (!listEl) return;
    const q = (query || '').trim().toLowerCase();
    const items = [];

    CMD_PALETTE_ITEMS.forEach(it => {
      if (!q || it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q)) {
        items.push({ kind: 'tab', id: it.id, title: it.title, sub: it.sub, icon: it.icon, color: it.color });
      }
    });

    if (q) {
      // Search branches from master data
      const master = (typeof getActiveMasterData === 'function') ? getActiveMasterData() : [];
      const seenBranches = new Set();
      for (let i = 0; i < master.length && seenBranches.size < 6; i++) {
        const b = master[i]._branch || String(master[i]['اسم الفرع'] || master[i]['الفرع'] || '').trim();
        if (b && !seenBranches.has(b) && b.toLowerCase().includes(q)) {
          seenBranches.add(b);
          items.push({ kind: 'branch', id: b, title: `مسار الفرع: ${b}`, sub: 'عرض التدرج اليومي والشهري للفرع', icon: 'fa-building', color: '#10b981' });
        }
      }
      // Search vehicles from companyFleet
      const fleet = Array.isArray(window.companyFleet) ? window.companyFleet : [];
      let carCount = 0;
      for (let i = 0; i < fleet.length && carCount < 6; i++) {
        const c = fleet[i];
        const hay = `${c.plate || ''} ${c.model || ''} ${c.branch || ''}`.toLowerCase();
        if (hay.includes(q)) {
          carCount++;
          items.push({ kind: 'car', id: c.plate || '', title: `سيارة: ${c.plate || '-'} (${c.model || 'مركبة'})`, sub: `${c.branch || ''} • ${c.fleetStatus || ''}`, icon: 'fa-car', color: '#f59e0b' });
        }
      }
    }

    if (items.length === 0) {
      listEl.innerHTML = '<div style="padding:20px; text-align:center; color:#94a3b8; font-weight:700;">لا توجد نتائج مطابقة</div>';
      return;
    }
    listEl.innerHTML = items.map(it => {
      const safeId = String(it.id).replace(/'/g, "\\'");
      return `
      <button type="button" class="cmd-palette-item" onclick="executeCommandPaletteItem('${safeId}', '${it.kind}')">
        <span class="cmd-palette-icon" style="color:${it.color}; background:${it.color}18;"><i class="fa-solid ${it.icon}"></i></span>
        <span style="flex:1; text-align:right;">
          <div style="font-weight:800; font-size:0.88rem;">${it.title}</div>
          <div style="font-size:0.74rem; color:#64748b;">${it.sub}</div>
        </span>
        <i class="fa-solid fa-arrow-left" style="color:#94a3b8; font-size:0.75rem;"></i>
      </button>`;
    }).join('');
  }
  window.renderCommandPaletteList = renderCommandPaletteList;

  function executeCommandPaletteItem(id, kind = 'tab') {
    closeCommandPalette();
    if (kind === 'branch' && typeof openBranchEvolutionFor === 'function') {
      openBranchEvolutionFor(id);
      return;
    }
    if (kind === 'car') {
      if (typeof switchSection === 'function') switchSection('fleet');
      setTimeout(() => {
        const inp = document.getElementById('flt-table-search');
        if (inp) {
          inp.value = id;
          if (typeof debouncedFleetSearch === 'function') debouncedFleetSearch();
        }
      }, 120);
      return;
    }
    if (id === '__stethoscope__') {
      if (typeof toggleStethoscopeModal === 'function') toggleStethoscopeModal();
      return;
    }
    if (typeof switchSection === 'function') switchSection(id);
  }
  window.executeCommandPaletteItem = executeCommandPaletteItem;

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      const modal = document.getElementById('cmd-palette-modal');
      if (modal && modal.style.display === 'flex') closeCommandPalette();
      else openCommandPalette();
    } else if (e.key === 'Escape') {
      closeCommandPalette();
    }
  });

  function toggleGlobalFiltersCollapse() {
    const bar = document.querySelector('.global-filters-bar');
    const btn = document.getElementById('gf-collapse-btn');
    if (!bar) return;
    const collapsed = bar.classList.toggle('gf-collapsed');
    if (btn) {
      btn.innerHTML = collapsed
        ? '<i class="fa-solid fa-chevron-down"></i> <span>إظهار الفلاتر</span>'
        : '<i class="fa-solid fa-chevron-up"></i> <span>طي الفلاتر</span>';
    }
    try { localStorage.setItem('fa_filters_collapsed', collapsed ? '1' : '0'); } catch (e) {}
  }
  window.toggleGlobalFiltersCollapse = toggleGlobalFiltersCollapse;

  document.addEventListener('DOMContentLoaded', function () {
    try {
      if (localStorage.getItem('fa_filters_collapsed') === '1') {
        const bar = document.querySelector('.global-filters-bar');
        const btn = document.getElementById('gf-collapse-btn');
        if (bar) bar.classList.add('gf-collapsed');
        if (btn) btn.innerHTML = '<i class="fa-solid fa-chevron-down"></i> <span>إظهار الفلاتر</span>';
      }
    } catch (e) {}
  });

  // ===================== UNIVERSAL TABLE COLUMN SORTING =====================
  document.addEventListener('click', function (e) {
    const th = e.target && e.target.closest ? e.target.closest('table thead th') : null;
    if (!th || th.hasAttribute('data-no-sort')) return;
    const table = th.closest('table');
    const tbody = table ? table.querySelector('tbody') : null;
    if (!tbody || tbody.rows.length <= 1) return;

    const colIdx = Array.from(th.parentNode.children).indexOf(th);
    if (colIdx < 0) return;

    const isAsc = !th.classList.contains('th-sort-asc');
    Array.from(th.parentNode.children).forEach(h => h.classList.remove('th-sort-asc', 'th-sort-desc'));
    th.classList.add(isAsc ? 'th-sort-asc' : 'th-sort-desc');

    const parseCell = (txt) => {
      const s = String(txt || '').trim();
      const numStr = s.replace(/ر\.س|عقد|سيارة|يوم|%|,|\s+/g, '');
      if (numStr !== '' && !isNaN(numStr) && /^-?\d+(\.\d+)?$/.test(numStr)) {
        return { type: 'num', val: parseFloat(numStr) };
      }
      return { type: 'str', val: s };
    };

    const rows = Array.from(tbody.rows);
    rows.sort((a, b) => {
      const ca = a.cells[colIdx] ? parseCell(a.cells[colIdx].innerText) : { type: 'str', val: '' };
      const cb = b.cells[colIdx] ? parseCell(b.cells[colIdx].innerText) : { type: 'str', val: '' };
      if (ca.type === 'num' && cb.type === 'num') {
        return isAsc ? ca.val - cb.val : cb.val - ca.val;
      }
      return isAsc
        ? String(ca.val).localeCompare(String(cb.val), 'ar')
        : String(cb.val).localeCompare(String(ca.val), 'ar');
    });
    const frag = document.createDocumentFragment();
    rows.forEach(r => frag.appendChild(r));
    tbody.appendChild(frag);
  });

  // ===================== PWA SERVICE WORKER REGISTRATION =====================
  if ('serviceWorker' in navigator && typeof location !== 'undefined' && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // ===================== QUICK TABLE COPY & CSV EXPORT =====================
  function extractTableMatrix(table) {
    if (!table) return [];
    const matrix = [];
    const rows = table.querySelectorAll('tr');
    rows.forEach(tr => {
      if (tr.style && tr.style.display === 'none') return;
      const cells = Array.from(tr.querySelectorAll('th, td')).map(c =>
        String(c.innerText || '').replace(/\s+/g, ' ').trim()
      );
      if (cells.length > 0) matrix.push(cells);
    });
    return matrix;
  }

  function copyTableToClipboard(btn) {
    const container = btn.closest('.table-container, .dashboard-card');
    const table = container ? container.querySelector('table') : null;
    if (!table) return;
    const matrix = extractTableMatrix(table);
    if (matrix.length === 0) return;
    const tsv = matrix.map(r => r.join('\t')).join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tsv).then(() => {
        if (typeof showToast === 'function') showToast(`تم نسخ ${matrix.length} صف للحافظة (جاهز للصق في Excel / WhatsApp)`, 'success');
      }).catch(() => {});
    }
  }
  window.copyTableToClipboard = copyTableToClipboard;

  function exportTableToCSV(btn) {
    const container = btn.closest('.table-container, .dashboard-card');
    const table = container ? container.querySelector('table') : null;
    if (!table) return;
    const matrix = extractTableMatrix(table);
    if (matrix.length === 0) return;
    const csv = '\uFEFF' + matrix.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `table-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    if (typeof showToast === 'function') showToast(`تم تصدير الجدول (${matrix.length} صف) بصيغة CSV`, 'success');
  }
  window.exportTableToCSV = exportTableToCSV;

  function injectQuickTableToolbars() {
    document.querySelectorAll('.table-container').forEach(container => {
      if (container.querySelector('.quick-table-tools') || !container.querySelector('table')) return;
      const bar = document.createElement('div');
      bar.className = 'quick-table-tools';
      bar.innerHTML = `
        <button type="button" class="qtt-btn" onclick="copyTableToClipboard(this)" title="نسخ الجدول للحافظة (Excel / WhatsApp)">
          <i class="fa-regular fa-copy"></i> <span>نسخ</span>
        </button>
        <button type="button" class="qtt-btn" onclick="exportTableToCSV(this)" title="تصدير الجدول بصيغة CSV">
          <i class="fa-solid fa-file-csv"></i> <span>CSV</span>
        </button>
      `;
      container.insertBefore(bar, container.firstChild);
    });
  }
  document.addEventListener('DOMContentLoaded', injectQuickTableToolbars);

  // ===================== LUXURY HEADER GREETING, ACTIONS MENU, SIDEBAR COLLAPSE & INSIGHTS =====================
  function updateLuxGreeting() {
    try {
      const hr = new Date().getHours();
      const greetWord = hr < 12 ? 'صباح الخير' : 'مساء الخير';
      const userEl = document.getElementById('nav-user-name');
      let firstName = 'محمود';
      if (userEl && userEl.innerText) {
        const raw = userEl.innerText.split('(')[0].trim();
        if (raw && !raw.includes('جاري')) firstName = raw.split(' ')[0];
      }
      const gLine = document.getElementById('lux-greeting-line');
      if (gLine) gLine.innerText = `${greetWord}، ${firstName}`;
      const gDate = document.getElementById('lux-greeting-date');
      if (gDate) {
        const formatted = new Intl.DateTimeFormat('ar-SA-u-nu-latn', {
          weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        }).format(new Date());
        gDate.innerText = formatted;
      }
    } catch (e) {}
  }
  window.updateLuxGreeting = updateLuxGreeting;
  document.addEventListener('DOMContentLoaded', updateLuxGreeting);

  function toggleSidebarCollapse() {
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    try { localStorage.setItem('fa_sidebar_collapsed', collapsed ? '1' : '0'); } catch (e) {}
  }
  window.toggleSidebarCollapse = toggleSidebarCollapse;
  document.addEventListener('DOMContentLoaded', function () {
    try {
      if (localStorage.getItem('fa_sidebar_collapsed') === '1') {
        document.body.classList.add('sidebar-collapsed');
      }
    } catch (e) {}
  });

  function toggleActionsDropdown(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    const menu = document.getElementById('lux-actions-menu');
    if (!menu) return;
    menu.style.display = (menu.style.display === 'none' || !menu.style.display) ? 'flex' : 'none';
  }
  window.toggleActionsDropdown = toggleActionsDropdown;

  function closeActionsDropdown() {
    const menu = document.getElementById('lux-actions-menu');
    if (menu) menu.style.display = 'none';
  }
  window.closeActionsDropdown = closeActionsDropdown;
  document.addEventListener('click', function (e) {
    const wrap = document.querySelector('.lux-actions-dropdown-wrap');
    if (wrap && !wrap.contains(e.target)) closeActionsDropdown();
  });

  function switchSmartInsightTab(paneKey, btn) {
    document.querySelectorAll('.lux-insight-tab').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    document.querySelectorAll('.lux-insight-pane').forEach(p => {
      p.style.display = (p.getAttribute('data-insight-pane') === paneKey) ? 'block' : 'none';
    });
  }
  window.switchSmartInsightTab = switchSmartInsightTab;

  function toggleAdvancedFiltersPanel() {
    const panel = document.getElementById('gf-advanced-panel');
    const btn = document.getElementById('gf-adv-toggle-btn');
    if (!panel) return;
    const show = (panel.style.display === 'none' || !panel.style.display);
    panel.style.display = show ? 'inline-flex' : 'none';
    if (btn) btn.classList.toggle('active', show);
  }
  window.toggleAdvancedFiltersPanel = toggleAdvancedFiltersPanel;
