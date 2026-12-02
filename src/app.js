import {
  acceptInvite,
  getSettings,
  getUser,
  handleAuthCallback,
  login,
  logout,
  oauthLogin,
  requestPasswordRecovery,
  signup,
  updateUser,
} from '@netlify/identity';

(function () {
  'use strict';

  const Core = window.MiPlataCore;
  if (!Core) {
    throw new Error('MiPlataCore no está disponible.');
  }

  const THEME_KEY = 'miplata_theme_v1';
  const IMPORT_DISMISSED_KEY = 'miplata_local_import_dismissed_v1';

  const COLOR_SWATCHES = [
    '#0F766E',
    '#F97316',
    '#3B82F6',
    '#8B5CF6',
    '#10B981',
    '#EC4899',
    '#EF4444',
    '#EAB308',
    '#6366F1',
    '#64748B',
  ];

  const ICON_PATHS = {
    food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    bus: '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    sparkle: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    card: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    tag: '<path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>',
    briefcase: '<rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  };

  const PROVIDER_LABELS = {
    google: 'Google',
    github: 'GitHub',
    gitlab: 'GitLab',
    bitbucket: 'Bitbucket',
    facebook: 'Facebook',
  };

  function createIconSvg(name, size = 16) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = ICON_PATHS[name] || ICON_PATHS.tag;
    return svg;
  }

  function loadLocalState() {
    try {
      const raw = window.localStorage.getItem(Core.STORAGE_KEY);
      if (!raw) return Core.createInitialState();
      return Core.parseBackup(raw);
    } catch {
      return Core.createInitialState();
    }
  }

  function saveLocalState(state) {
    try {
      window.localStorage.setItem(Core.STORAGE_KEY, Core.serializeBackup(state));
    } catch {
      // Ignore storage restrictions
    }
  }

  const todayISO = Core.getTodayISO();
  const currentMonthKey = Core.getMonthKey(todayISO);

  const ui = {
    mode: 'local', // 'cloud' | 'local'
    user: null,
    identitySettings: null,
    authTab: 'login',
    inviteToken: null,
    state: Core.createInitialState(),
    selectedMonth: currentMonthKey,
    entryType: 'expense',
    entryCategoryId: 'alimentacion',
    entryWallet: 'efectivo',
    entryGoalId: '',
    breakdownType: 'expense',
    filterType: 'all',
    filterCategoryId: 'all',
    filterStatus: 'all',
    filterWallet: 'all',
    filterSearch: '',
    editType: 'expense',
    editStatus: 'executed',
    newCatType: 'expense',
    newCatColor: COLOR_SWATCHES[0],
    recType: 'expense',
    goalKind: 'debt',
    toastTimer: null,
    undoAction: null,
    busy: false,
  };

  const el = {
    appLoading: document.getElementById('appLoading'),
    appLoadingText: document.getElementById('appLoadingText'),
    authView: document.getElementById('authView'),
    appShell: document.getElementById('appShell'),

    btnAuthTheme: document.getElementById('btnAuthTheme'),
    authTabs: document.getElementById('authTabs'),
    tabLogin: document.getElementById('tabLogin'),
    tabSignup: document.getElementById('tabSignup'),
    authForm: document.getElementById('authForm'),
    authNameGroup: document.getElementById('authNameGroup'),
    authName: document.getElementById('authName'),
    authEmail: document.getElementById('authEmail'),
    authPassword: document.getElementById('authPassword'),
    btnForgotPassword: document.getElementById('btnForgotPassword'),
    authError: document.getElementById('authError'),
    authInfo: document.getElementById('authInfo'),
    authSubmitBtn: document.getElementById('authSubmitBtn'),

    inviteForm: document.getElementById('inviteForm'),
    invitePassword: document.getElementById('invitePassword'),
    inviteError: document.getElementById('inviteError'),
    inviteSubmitBtn: document.getElementById('inviteSubmitBtn'),

    recoveryForm: document.getElementById('recoveryForm'),
    recoveryPassword: document.getElementById('recoveryPassword'),
    recoveryError: document.getElementById('recoveryError'),
    recoverySubmitBtn: document.getElementById('recoverySubmitBtn'),

    oauthSection: document.getElementById('oauthSection'),
    oauthProviders: document.getElementById('oauthProviders'),

    userBadge: document.getElementById('userBadge'),
    btnLogout: document.getElementById('btnLogout'),
    localImportBanner: document.getElementById('localImportBanner'),
    localImportDesc: document.getElementById('localImportDesc'),
    btnImportLocalToCloud: document.getElementById('btnImportLocalToCloud'),
    btnDismissLocalImport: document.getElementById('btnDismissLocalImport'),

    btnPrevMonth: document.getElementById('btnPrevMonth'),
    btnCurrentMonth: document.getElementById('btnCurrentMonth'),
    btnNextMonth: document.getElementById('btnNextMonth'),
    btnToggleAllMonths: document.getElementById('btnToggleAllMonths'),
    btnToggleTheme: document.getElementById('btnToggleTheme'),
    btnOpenGoals: document.getElementById('btnOpenGoals'),
    btnOpenRecurring: document.getElementById('btnOpenRecurring'),
    btnOpenCategories: document.getElementById('btnOpenCategories'),
    btnOpenBackup: document.getElementById('btnOpenBackup'),

    txForm: document.getElementById('txForm'),
    txAmount: document.getElementById('txAmount'),
    btnClearAmount: document.getElementById('btnClearAmount'),
    txCategoryGrid: document.getElementById('txCategoryGrid'),
    btnQuickNewCat: document.getElementById('btnQuickNewCat'),
    txWalletGrid: document.getElementById('txWalletGrid'),
    txGoalGroup: document.getElementById('txGoalGroup'),
    txGoalSelect: document.getElementById('txGoalSelect'),
    txNote: document.getElementById('txNote'),
    txDate: document.getElementById('txDate'),
    txPending: document.getElementById('txPending'),
    txFormError: document.getElementById('txFormError'),
    txSubmitBtn: document.getElementById('txSubmitBtn'),

    summaryHeading: document.getElementById('summaryHeading'),
    summaryBalance: document.getElementById('summaryBalance'),
    dueAlertPill: document.getElementById('dueAlertPill'),
    summaryStatusPill: document.getElementById('summaryStatusPill'),
    summaryMessage: document.getElementById('summaryMessage'),
    summaryIncome: document.getElementById('summaryIncome'),
    summaryIncomeCount: document.getElementById('summaryIncomeCount'),
    summaryExpense: document.getElementById('summaryExpense'),
    summaryExpenseCount: document.getElementById('summaryExpenseCount'),
    summaryRatioLabel: document.getElementById('summaryRatioLabel'),
    summaryRatioBar: document.getElementById('summaryRatioBar'),
    projectedStrip: document.getElementById('projectedStrip'),
    summaryProjectedBalance: document.getElementById('summaryProjectedBalance'),
    summaryPendingExpense: document.getElementById('summaryPendingExpense'),
    summaryPendingIncome: document.getElementById('summaryPendingIncome'),

    walletsGrid: document.getElementById('walletsGrid'),
    btnOpenBudgets: document.getElementById('btnOpenBudgets'),
    breakdownList: document.getElementById('breakdownList'),
    goalsList: document.getElementById('goalsList'),
    btnManageGoals: document.getElementById('btnManageGoals'),
    evolutionComparison: document.getElementById('evolutionComparison'),
    evolutionChart: document.getElementById('evolutionChart'),

    historyCountLabel: document.getElementById('historyCountLabel'),
    btnQuickGenerateRecurring: document.getElementById('btnQuickGenerateRecurring'),
    activeFilterBadge: document.getElementById('activeFilterBadge'),
    activeFilterText: document.getElementById('activeFilterText'),
    btnClearCategoryFilter: document.getElementById('btnClearCategoryFilter'),
    filterSearch: document.getElementById('filterSearch'),
    filterCategory: document.getElementById('filterCategory'),
    filterWallet: document.getElementById('filterWallet'),
    pendingCountBadge: document.getElementById('pendingCountBadge'),
    transactionsList: document.getElementById('transactionsList'),

    budgetsModal: document.getElementById('budgetsModal'),
    budgetsForm: document.getElementById('budgetsForm'),
    budgetsList: document.getElementById('budgetsList'),
    budgetsFormError: document.getElementById('budgetsFormError'),
    budgetsSaveBtn: document.getElementById('budgetsSaveBtn'),

    goalsModal: document.getElementById('goalsModal'),
    goalForm: document.getElementById('goalForm'),
    goalTitle: document.getElementById('goalTitle'),
    goalTarget: document.getElementById('goalTarget'),
    goalInitialPaid: document.getElementById('goalInitialPaid'),
    goalInstallmentsRow: document.getElementById('goalInstallmentsRow'),
    goalTotalInst: document.getElementById('goalTotalInst'),
    goalDoneInst: document.getElementById('goalDoneInst'),
    goalMonthlyAmount: document.getElementById('goalMonthlyAmount'),
    goalAddPending: document.getElementById('goalAddPending'),
    goalAddRecurring: document.getElementById('goalAddRecurring'),
    goalFormError: document.getElementById('goalFormError'),
    goalSubmitBtn: document.getElementById('goalSubmitBtn'),
    goalsModalList: document.getElementById('goalsModalList'),

    recurringModal: document.getElementById('recurringModal'),
    recurringForm: document.getElementById('recurringForm'),
    recNote: document.getElementById('recNote'),
    recAmount: document.getElementById('recAmount'),
    recDay: document.getElementById('recDay'),
    recCategory: document.getElementById('recCategory'),
    recWallet: document.getElementById('recWallet'),
    recGoalGroup: document.getElementById('recGoalGroup'),
    recGoal: document.getElementById('recGoal'),
    recFormError: document.getElementById('recFormError'),
    recSubmitBtn: document.getElementById('recSubmitBtn'),
    recurringTotals: document.getElementById('recurringTotals'),
    recurringList: document.getElementById('recurringList'),
    btnGenerateRecurringMonth: document.getElementById('btnGenerateRecurringMonth'),

    editModal: document.getElementById('editModal'),
    editForm: document.getElementById('editForm'),
    editTxId: document.getElementById('editTxId'),
    editAmount: document.getElementById('editAmount'),
    editCategory: document.getElementById('editCategory'),
    editNote: document.getElementById('editNote'),
    editDate: document.getElementById('editDate'),
    editWallet: document.getElementById('editWallet'),
    editGoalGroup: document.getElementById('editGoalGroup'),
    editGoal: document.getElementById('editGoal'),
    editFormError: document.getElementById('editFormError'),

    categoriesModal: document.getElementById('categoriesModal'),
    newCategoryForm: document.getElementById('newCategoryForm'),
    newCatName: document.getElementById('newCatName'),
    colorSwatches: document.getElementById('colorSwatches'),
    catFormError: document.getElementById('catFormError'),
    customCategoriesList: document.getElementById('customCategoriesList'),

    backupModal: document.getElementById('backupModal'),
    backupIntroText: document.getElementById('backupIntroText'),
    btnExportCSV: document.getElementById('btnExportCSV'),
    btnDownloadBackup: document.getElementById('btnDownloadBackup'),
    inputRestoreBackup: document.getElementById('inputRestoreBackup'),
    btnResetAll: document.getElementById('btnResetAll'),

    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage'),
    toastUndoBtn: document.getElementById('toastUndoBtn'),
  };

  function showScreen(screen) {
    el.appLoading.hidden = screen !== 'loading';
    el.authView.hidden = screen !== 'auth';
    el.appShell.hidden = screen !== 'app';
  }

  function showFormError(errorEl, message) {
    errorEl.textContent = message || '';
    errorEl.hidden = !message;
  }

  function updateThemeButton(btn, isDark) {
    if (!btn) return;
    btn.replaceChildren();
    btn.appendChild(createIconSvg(isDark ? 'sun' : 'moon', 15));
    const label = document.createElement('span');
    label.textContent = isDark ? 'Claro' : 'Oscuro';
    btn.appendChild(label);
    btn.setAttribute('aria-pressed', String(isDark));
    btn.title = isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  }

  function applyTheme(theme, persist = true) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = normalized;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', normalized === 'dark' ? '#0B1210' : '#0F766E');
    }

    if (persist) {
      try {
        window.localStorage.setItem(THEME_KEY, normalized);
      } catch {
        // Ignore storage restrictions
      }
    }

    const isDark = normalized === 'dark';
    updateThemeButton(el.btnToggleTheme, isDark);
    updateThemeButton(el.btnAuthTheme, isDark);
  }

  function showToast(message, undoFn = null) {
    if (ui.toastTimer) {
      clearTimeout(ui.toastTimer);
    }
    ui.undoAction = undoFn;
    el.toastMessage.textContent = message;
    el.toastUndoBtn.hidden = typeof undoFn !== 'function';
    el.toast.hidden = false;

    ui.toastTimer = setTimeout(() => {
      el.toast.hidden = true;
      ui.undoAction = null;
    }, 5200);
  }

  function translateAuthError(err) {
    const raw = String(err?.message || '').toLowerCase();
    if (raw.includes('invalid login') || raw.includes('invalid_grant') || err?.status === 400 || err?.status === 401) {
      return 'Correo o contraseña incorrectos.';
    }
    if (raw.includes('already') || raw.includes('exists') || raw.includes('registered')) {
      return 'Ya existe una cuenta registrada con ese correo.';
    }
    if (raw.includes('password') && (raw.includes('6') || raw.includes('short') || raw.includes('length'))) {
      return 'La contraseña debe tener al menos 6 caracteres.';
    }
    if (raw.includes('not confirmed') || raw.includes('confirm')) {
      return 'Tu cuenta aún no ha sido confirmada. Revisa tu correo.';
    }
    if (raw.includes('signup') && raw.includes('disabled')) {
      return 'El registro público está desactivado. Pide una invitación.';
    }
    return err?.message || 'No se pudo completar la operación. Intenta de nuevo.';
  }

  async function apiRequest(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    if (res.status === 401) {
      ui.user = null;
      showScreen('auth');
      showFormError(el.authError, 'Tu sesión expiró. Inicia sesión nuevamente.');
      throw new Error('Sesión expirada');
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok) {
      throw new Error(data?.error || 'Error de conexión con el servidor.');
    }
    return data;
  }

  function persistLocalIfNeeded() {
    if (ui.mode === 'local') {
      saveLocalState(ui.state);
    }
  }

  function getCategoriesByType(type) {
    return ui.state.categories.filter((c) => c.type === type);
  }

  function ensureValidEntryCategory() {
    const valid = getCategoriesByType(ui.entryType);
    if (!valid.some((c) => c.id === ui.entryCategoryId)) {
      ui.entryCategoryId = valid[0] ? valid[0].id : '';
    }
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = false;
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.hidden = true;
  }

  function renderHeaderUser() {
    if (ui.mode === 'cloud' && ui.user) {
      el.userBadge.textContent = ui.user.email || ui.user.name || 'Nube activa';
      el.userBadge.classList.add('is-cloud');
      el.userBadge.title = `Sincronizado en la nube (${ui.user.email || ''})`;
      el.btnLogout.hidden = false;
      el.backupIntroText.textContent =
        'Tus datos están guardados y sincronizados en tu cuenta en la nube. También puedes descargarlos en Excel o JSON.';
    } else {
      el.userBadge.textContent = 'Modo local';
      el.userBadge.classList.remove('is-cloud');
      el.userBadge.title = 'Guardado localmente en este navegador';
      el.btnLogout.hidden = true;
      el.backupIntroText.textContent =
        'Tus datos se guardan automáticamente en este navegador. Desde aquí puedes descargarlos para Excel o guardar una copia segura.';
    }
  }

  function updateLocalImportBanner() {
    if (ui.mode !== 'cloud' || ui.state.transactions.length > 0) {
      el.localImportBanner.hidden = true;
      return;
    }

    try {
      if (window.localStorage.getItem(IMPORT_DISMISSED_KEY) === '1') {
        el.localImportBanner.hidden = true;
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    const local = loadLocalState();
    if (local.transactions.length === 0) {
      el.localImportBanner.hidden = true;
      return;
    }

    el.localImportDesc.textContent = `Encontramos ${local.transactions.length} movimientos locales en este dispositivo. ¿Quieres pasarlos a tu cuenta en la nube?`;
    el.localImportBanner.hidden = false;
  }

  function renderPeriodHeader() {
    const isAll = ui.selectedMonth === 'all';
    el.btnCurrentMonth.textContent = Core.formatMonthLabel(ui.selectedMonth);
    el.btnToggleAllMonths.classList.toggle('is-active', isAll);
    el.btnToggleAllMonths.setAttribute('aria-pressed', String(isAll));
    el.btnPrevMonth.disabled = isAll;
    el.btnNextMonth.disabled = isAll;
  }

  function renderEntryForm() {
    ensureValidEntryCategory();

    document.querySelectorAll('[data-tx-type]').forEach((btn) => {
      const active = btn.dataset.txType === ui.entryType;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-expense', active && ui.entryType === 'expense');
      btn.classList.toggle('is-income', active && ui.entryType === 'income');
      btn.setAttribute('aria-pressed', String(active));
    });

    el.txSubmitBtn.textContent = ui.entryType === 'expense' ? 'Registrar gasto' : 'Registrar ingreso';
    el.txSubmitBtn.classList.toggle('is-expense', ui.entryType === 'expense');
    el.txSubmitBtn.classList.toggle('is-income', ui.entryType === 'income');

    el.txCategoryGrid.replaceChildren();
    const cats = getCategoriesByType(ui.entryType);
    for (const cat of cats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-pill';
      if (cat.id === ui.entryCategoryId) {
        btn.classList.add('is-selected');
      }
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(cat.id === ui.entryCategoryId));
      btn.addEventListener('click', () => {
        ui.entryCategoryId = cat.id;
        renderEntryForm();
      });

      const badge = document.createElement('span');
      badge.className = 'cat-icon-badge';
      badge.style.backgroundColor = cat.color;
      badge.appendChild(createIconSvg(cat.icon, 14));

      const label = document.createElement('span');
      label.className = 'cat-pill-name';
      label.textContent = cat.name;

      btn.appendChild(badge);
      btn.appendChild(label);
      el.txCategoryGrid.appendChild(btn);
    }

    el.txWalletGrid.replaceChildren();
    for (const pm of Core.PAYMENT_METHODS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wallet-pill-btn';
      if (pm.id === ui.entryWallet) btn.classList.add('is-selected');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(pm.id === ui.entryWallet));
      btn.addEventListener('click', () => {
        ui.entryWallet = pm.id;
        renderEntryForm();
      });

      const dot = document.createElement('span');
      dot.className = 'wallet-dot';
      dot.style.backgroundColor = pm.color;

      const text = document.createElement('span');
      text.textContent = pm.name;

      btn.appendChild(dot);
      btn.appendChild(text);
      el.txWalletGrid.appendChild(btn);
    }

    populateGoalSelect(el.txGoalSelect, el.txGoalGroup, ui.entryGoalId);
  }

  function populateWalletSelect(selectEl, selectedWallet) {
    selectEl.replaceChildren();
    for (const pm of Core.PAYMENT_METHODS) {
      const opt = document.createElement('option');
      opt.value = pm.id;
      opt.textContent = pm.name;
      selectEl.appendChild(opt);
    }
    selectEl.value = Core.normalizePaymentMethod(selectedWallet);
  }

  function populateGoalSelect(selectEl, groupEl, selectedGoalId = '') {
    const goals = Array.isArray(ui.state.goalsDebts) ? ui.state.goalsDebts : [];
    if (goals.length === 0) {
      groupEl.hidden = true;
      selectEl.value = '';
      return;
    }
    groupEl.hidden = false;
    selectEl.replaceChildren();
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'Ninguna';
    selectEl.appendChild(noneOpt);

    for (const g of goals) {
      const opt = document.createElement('option');
      opt.value = g.id;
      opt.textContent = `${g.kind === 'debt' ? 'Deuda' : 'Meta'}: ${g.title}`;
      selectEl.appendChild(opt);
    }

    selectEl.value = goals.some((g) => g.id === selectedGoalId) ? selectedGoalId : '';
  }

  function renderSummary(periodTxs) {
    const summary = Core.computeSummary(periodTxs);
    const periodName =
      ui.selectedMonth === 'all' ? 'total acumulado' : Core.formatMonthLabel(ui.selectedMonth);

    el.summaryHeading.textContent =
      ui.selectedMonth === 'all' ? 'Saldo real total' : `Saldo real hoy (${periodName})`;

    el.summaryBalance.textContent = Core.formatCOP(summary.balance);
    el.summaryBalance.classList.toggle('is-positive', summary.balance > 0);
    el.summaryBalance.classList.toggle('is-negative', summary.balance < 0);

    el.summaryIncome.textContent = Core.formatCOP(summary.totalIncome);
    el.summaryIncomeCount.textContent =
      summary.incomeCount === 1 ? '1 ingreso ejecutado' : `${summary.incomeCount} ingresos ejecutados`;

    el.summaryExpense.textContent = Core.formatCOP(summary.totalExpense);
    el.summaryExpenseCount.textContent =
      summary.expenseCount === 1 ? '1 gasto ejecutado' : `${summary.expenseCount} gastos ejecutados`;

    const hasPending = summary.pendingExpenseCount > 0 || summary.pendingIncomeCount > 0;
    el.projectedStrip.hidden = !hasPending;
    if (hasPending) {
      el.summaryProjectedBalance.textContent = Core.formatCOP(summary.projectedBalance);
      el.summaryProjectedBalance.classList.toggle('is-positive', summary.projectedBalance > 0);
      el.summaryProjectedBalance.classList.toggle('is-negative', summary.projectedBalance < 0);

      if (summary.pendingExpenseCount > 0) {
        el.summaryPendingExpense.textContent = `Por pagar: ${Core.formatCOP(summary.pendingExpense)}`;
        el.summaryPendingExpense.hidden = false;
      } else {
        el.summaryPendingExpense.hidden = true;
      }

      if (summary.pendingIncomeCount > 0) {
        el.summaryPendingIncome.textContent = `Por recibir: ${Core.formatCOP(summary.pendingIncome)}`;
        el.summaryPendingIncome.hidden = false;
      } else {
        el.summaryPendingIncome.hidden = true;
      }
    }

    const totalExecuted = summary.incomeCount + summary.expenseCount;
    const totalPending = summary.pendingIncomeCount + summary.pendingExpenseCount;
    el.summaryStatusPill.className = 'status-pill';

    if (totalExecuted === 0 && totalPending === 0) {
      el.summaryStatusPill.textContent = 'Sin movimientos aún';
      el.summaryMessage.textContent =
        'Empieza registrando tu último gasto o ingreso; tomará menos de 5 segundos.';
    } else if (totalExecuted === 0 && totalPending > 0) {
      el.summaryStatusPill.textContent = `${totalPending} pendiente${totalPending === 1 ? '' : 's'}`;
      el.summaryStatusPill.classList.add('is-warn');
      el.summaryMessage.textContent = `Tienes ${Core.formatCOP(summary.pendingExpense)} por pagar pendientes. Márcalos como ejecutados cuando los pagues.`;
    } else if (summary.totalIncome === 0 && summary.totalExpense > 0) {
      el.summaryStatusPill.textContent = 'Faltan ingresos por registrar';
      el.summaryStatusPill.classList.add('is-warn');
      el.summaryMessage.textContent =
        'Ya estás anotando tus gastos. Registra lo que recibes para ver tu saldo real disponible.';
    } else if (summary.balance < 0) {
      el.summaryStatusPill.textContent = 'Gastos por encima del ingreso';
      el.summaryStatusPill.classList.add('is-alert');
      el.summaryMessage.textContent = `Tus gastos superan lo recibido por ${Core.formatCOP(Math.abs(summary.balance))}. Revisa abajo en qué categoría se fue más.`;
    } else if (summary.pendingExpense > 0 && summary.projectedBalance < 0) {
      el.summaryStatusPill.textContent = 'Ojo con tus pendientes';
      el.summaryStatusPill.classList.add('is-alert');
      el.summaryMessage.textContent = `Hoy tienes ${Core.formatCOP(summary.balance)}, pero tus pendientes suman ${Core.formatCOP(summary.pendingExpense)} y quedarías en ${Core.formatCOP(summary.projectedBalance)}.`;
    } else if (summary.pendingExpense > 0) {
      el.summaryStatusPill.textContent = 'Proyectado bajo control';
      el.summaryStatusPill.classList.add('is-good');
      el.summaryMessage.textContent = `Hoy tienes ${Core.formatCOP(summary.balance)}, y tras pagar ${Core.formatCOP(summary.pendingExpense)} pendientes te quedan ${Core.formatCOP(summary.projectedBalance)} libres.`;
    } else if (summary.spentRatio >= 85) {
      el.summaryStatusPill.textContent = 'Margen ajustado';
      el.summaryStatusPill.classList.add('is-warn');
      el.summaryMessage.textContent = `Has usado el ${summary.spentRatio}% de tus ingresos. Te quedan ${Core.formatCOP(summary.balance)} disponibles.`;
    } else {
      el.summaryStatusPill.textContent = 'Bajo control';
      el.summaryStatusPill.classList.add('is-good');
      el.summaryMessage.textContent = `¡Vas muy bien! Conservas ${Core.formatCOP(summary.balance)} (${summary.savedRatio}% de lo recibido).`;
    }

    const barWidth = Math.min(100, Math.max(0, summary.spentRatio));
    el.summaryRatioLabel.textContent = `${summary.spentRatio}%`;
    el.summaryRatioBar.style.width = `${barWidth}%`;
    el.summaryRatioBar.classList.toggle('is-warn', summary.spentRatio >= 80 && summary.spentRatio < 100);
    el.summaryRatioBar.classList.toggle('is-alert', summary.spentRatio >= 100);

    const localToday = Core.getTodayISO();
    const urgentPending = periodTxs.filter((tx) => {
      if (Core.normalizeStatus(tx.status) !== 'pending') return false;
      const due = Core.getDueInfo(tx.date, localToday);
      return due.level === 'overdue' || due.level === 'today';
    });

    if (urgentPending.length > 0) {
      const overdueCount = urgentPending.filter(
        (tx) => Core.getDueInfo(tx.date, localToday).level === 'overdue'
      ).length;
      el.dueAlertPill.textContent =
        overdueCount > 0
          ? `${overdueCount} vencido${overdueCount === 1 ? '' : 's'}`
          : `${urgentPending.length} vence hoy`;
      el.dueAlertPill.hidden = false;
    } else {
      el.dueAlertPill.hidden = true;
    }
  }

  function renderWallets(periodTxs) {
    const wallets = Core.computeWalletSummary(periodTxs);
    el.walletsGrid.replaceChildren();

    for (const w of wallets) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'wallet-card';
      if (ui.filterWallet === w.id) {
        card.classList.add('is-active');
      }
      card.addEventListener('click', () => {
        ui.filterWallet = ui.filterWallet === w.id ? 'all' : w.id;
        renderAll();
      });

      const top = document.createElement('div');
      top.className = 'wallet-card-top';

      const dot = document.createElement('span');
      dot.className = 'wallet-dot';
      dot.style.backgroundColor = w.color;

      const name = document.createElement('span');
      name.textContent = w.name;

      top.appendChild(dot);
      top.appendChild(name);

      const amount = document.createElement('span');
      amount.className = `wallet-card-amount${w.isCredit && w.expense > 0 ? ' is-credit' : ''}`;
      if (w.isCredit) {
        amount.textContent = Core.formatCOP(w.expense);
      } else {
        amount.textContent = Core.formatCOP(w.balance);
      }

      const sub = document.createElement('span');
      sub.className = 'wallet-card-sub';
      if (w.isCredit) {
        sub.textContent = w.count === 0 ? 'Sin consumos' : `Consumo acumulado (${w.count})`;
      } else {
        sub.textContent = w.count === 0 ? 'Sin movimientos' : `${w.count} ejecutado${w.count === 1 ? '' : 's'}`;
      }

      card.appendChild(top);
      card.appendChild(amount);
      card.appendChild(sub);
      el.walletsGrid.appendChild(card);
    }
  }

  function renderBreakdown(periodTxs) {
    document.querySelectorAll('[data-breakdown-type]').forEach((btn) => {
      const active = btn.dataset.breakdownType === ui.breakdownType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const items = Core.computeCategoryBreakdown(
      periodTxs,
      ui.state.categories,
      ui.breakdownType,
      ui.state.budgets || {}
    );
    el.breakdownList.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'card-subtitle';
      empty.textContent =
        ui.breakdownType === 'expense'
          ? 'No hay gastos registrados en este período.'
          : 'No hay ingresos registrados en este período.';
      el.breakdownList.appendChild(empty);
      return;
    }

    for (const item of items) {
      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = 'breakdown-item';
      if (ui.filterCategoryId === item.categoryId) {
        rowBtn.classList.add('is-active');
      }

      rowBtn.addEventListener('click', () => {
        if (ui.filterCategoryId === item.categoryId) {
          ui.filterCategoryId = 'all';
        } else {
          ui.filterCategoryId = item.categoryId;
          ui.filterType = ui.breakdownType;
        }
        renderAll();
      });

      const topRow = document.createElement('div');
      topRow.className = 'breakdown-row';

      const nameWrap = document.createElement('div');
      nameWrap.className = 'breakdown-name-wrap';

      const badge = document.createElement('span');
      badge.className = 'cat-icon-badge';
      badge.style.backgroundColor = item.color;
      badge.appendChild(createIconSvg(item.icon, 14));

      const nameSpan = document.createElement('span');
      nameSpan.className = 'breakdown-name';
      nameSpan.textContent = item.name;

      nameWrap.appendChild(badge);
      nameWrap.appendChild(nameSpan);

      const figures = document.createElement('div');
      figures.className = 'breakdown-figures';

      const amountSpan = document.createElement('span');
      amountSpan.className = 'breakdown-amount';
      amountSpan.textContent = Core.formatCOP(item.amount);

      const pctSpan = document.createElement('span');
      pctSpan.className = 'breakdown-pct';
      pctSpan.textContent = `${item.percentage}%`;

      figures.appendChild(amountSpan);
      figures.appendChild(pctSpan);

      topRow.appendChild(nameWrap);
      topRow.appendChild(figures);

      const track = document.createElement('div');
      track.className = 'breakdown-bar-track';

      const fill = document.createElement('div');
      fill.className = 'breakdown-bar-fill';
      if (item.budgetLimit > 0) {
        fill.style.width = `${Math.min(100, Math.max(4, item.budgetRatio))}%`;
        fill.classList.add(`budget-${item.budgetStatus}`);
      } else {
        fill.style.width = `${Math.max(3, item.percentage)}%`;
        fill.style.backgroundColor = item.color;
      }

      track.appendChild(fill);

      rowBtn.appendChild(topRow);
      rowBtn.appendChild(track);

      if (item.budgetLimit > 0) {
        const bMeta = document.createElement('div');
        bMeta.className = `budget-meta is-${item.budgetStatus}`;

        const leftTxt = document.createElement('span');
        leftTxt.textContent =
          item.budgetStatus === 'over'
            ? `Superaste el tope (${item.budgetRatio}%)`
            : `${item.budgetRatio}% del tope`;

        const rightTxt = document.createElement('span');
        rightTxt.textContent = `Tope: ${Core.formatCOP(item.budgetLimit)}`;

        bMeta.appendChild(leftTxt);
        bMeta.appendChild(rightTxt);
        rowBtn.appendChild(bMeta);
      }

      el.breakdownList.appendChild(rowBtn);
    }
  }

  function renderGoalsCard() {
    const goals = Core.computeGoalsProgress(ui.state.goalsDebts || [], ui.state.transactions);
    el.goalsList.replaceChildren();

    if (goals.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'card-subtitle';
      empty.textContent =
        'Todavía no has creado deudas por cuotas ni metas de ahorro. Toca "Gestionar" para agregar una.';
      el.goalsList.appendChild(empty);
      return;
    }

    for (const g of goals) {
      const card = document.createElement('div');
      card.className = 'goal-card';

      const top = document.createElement('div');
      top.className = 'goal-card-top';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'goal-title-wrap';

      const pill = document.createElement('span');
      pill.className = `goal-kind-pill ${g.kind === 'debt' ? 'is-debt' : 'is-goal'}`;
      pill.textContent = g.kind === 'debt' ? 'Deuda' : 'Meta';

      const title = document.createElement('p');
      title.className = 'goal-title';
      title.textContent = g.title;

      titleWrap.appendChild(pill);
      titleWrap.appendChild(title);

      const payBtn = document.createElement('button');
      payBtn.type = 'button';
      payBtn.className = 'btn-demo btn-compact';
      payBtn.textContent = g.kind === 'debt' ? '+ Pagar cuota' : '+ Abonar';
      payBtn.addEventListener('click', () => {
        ui.entryType = 'expense';
        ui.entryCategoryId = g.kind === 'debt' ? 'deudas' : 'otros_gastos';
        ui.entryGoalId = g.id;
        el.txNote.value = g.kind === 'debt' ? `Cuota ${g.title}` : `Abono ${g.title}`;
        if (el.txPending) el.txPending.checked = false;
        renderEntryForm();
        el.txForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.txAmount.focus();
      });

      top.appendChild(titleWrap);
      top.appendChild(payBtn);

      const figures = document.createElement('div');
      figures.className = 'goal-figures';

      const leftFig = document.createElement('span');
      const instText =
        g.totalInstallments != null
          ? ` · Cuota ${g.paidInstallments}/${g.totalInstallments}`
          : '';
      leftFig.textContent = `${Core.formatCOP(g.paidAmount)} de ${Core.formatCOP(g.targetAmount)} (${g.percentage}%)${instText}`;

      const rightFig = document.createElement('span');
      rightFig.textContent = g.isCompleted
        ? '¡Completado!'
        : `Faltan ${Core.formatCOP(g.remainingAmount)}`;

      figures.appendChild(leftFig);
      figures.appendChild(rightFig);

      const track = document.createElement('div');
      track.className = 'goal-progress-track';

      const fill = document.createElement('div');
      fill.className = `goal-progress-fill${g.isCompleted ? ' is-complete' : ''}`;
      fill.style.width = `${Math.max(2, g.percentage)}%`;

      track.appendChild(fill);

      card.appendChild(top);
      card.appendChild(figures);
      card.appendChild(track);
      el.goalsList.appendChild(card);
    }
  }

  function renderEvolutionCard() {
    const endMonth =
      ui.selectedMonth === 'all' ? Core.getMonthKey(Core.getTodayISO()) : ui.selectedMonth;
    const series = Core.computeMonthlyEvolution(ui.state.transactions, endMonth, 6);
    const comparison = Core.computeMonthComparison(ui.state.transactions, ui.selectedMonth);

    el.evolutionComparison.textContent = comparison.message;
    el.evolutionChart.replaceChildren();

    const maxVal = series.reduce((m, s) => Math.max(m, s.income, s.expense), 0);

    for (const bucket of series) {
      const col = document.createElement('button');
      col.type = 'button';
      col.className = 'evo-col';
      if (bucket.monthKey === ui.selectedMonth) {
        col.classList.add('is-active');
      }
      col.title = `${Core.formatMonthLabel(bucket.monthKey)}: Recibido ${Core.formatCOP(bucket.income)} · Gastado ${Core.formatCOP(bucket.expense)}`;
      col.addEventListener('click', () => {
        ui.selectedMonth = bucket.monthKey;
        renderAll();
      });

      const bars = document.createElement('div');
      bars.className = 'evo-bars';

      const incBar = document.createElement('div');
      incBar.className = 'evo-bar is-income';
      const incPct = maxVal > 0 ? Math.round((bucket.income / maxVal) * 100) : 0;
      incBar.style.height = bucket.income > 0 ? `${Math.max(8, incPct)}%` : '3px';

      const expBar = document.createElement('div');
      expBar.className = 'evo-bar is-expense';
      const expPct = maxVal > 0 ? Math.round((bucket.expense / maxVal) * 100) : 0;
      expBar.style.height = bucket.expense > 0 ? `${Math.max(8, expPct)}%` : '3px';

      bars.appendChild(incBar);
      bars.appendChild(expBar);

      const label = document.createElement('span');
      label.className = 'evo-label';
      label.textContent = bucket.shortLabel;

      col.appendChild(bars);
      col.appendChild(label);
      el.evolutionChart.appendChild(col);
    }
  }

  function renderFilterControls(periodTxs = []) {
    document.querySelectorAll('[data-filter-type]').forEach((btn) => {
      const active = btn.dataset.filterType === ui.filterType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    document.querySelectorAll('[data-filter-status]').forEach((btn) => {
      const active = btn.dataset.filterStatus === ui.filterStatus;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const pendingTotal = periodTxs.filter((tx) => Core.normalizeStatus(tx.status) === 'pending').length;
    el.pendingCountBadge.textContent = String(pendingTotal);
    el.pendingCountBadge.hidden = pendingTotal === 0;

    const hasRecurring = Array.isArray(ui.state.recurringTemplates) && ui.state.recurringTemplates.length > 0;
    el.btnQuickGenerateRecurring.hidden = !hasRecurring || ui.selectedMonth === 'all';

    const previous = ui.filterCategoryId;
    el.filterCategory.replaceChildren();
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Todas las categorías';
    el.filterCategory.appendChild(allOpt);

    const visibleCategories =
      ui.filterType === 'all'
        ? ui.state.categories
        : ui.state.categories.filter((c) => c.type === ui.filterType);

    for (const cat of visibleCategories) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.name;
      el.filterCategory.appendChild(opt);
    }

    if (visibleCategories.some((c) => c.id === previous)) {
      el.filterCategory.value = previous;
    } else {
      ui.filterCategoryId = 'all';
      el.filterCategory.value = 'all';
    }

    if (ui.filterCategoryId !== 'all') {
      const activeCat = ui.state.categories.find((c) => c.id === ui.filterCategoryId);
      el.activeFilterText.textContent = activeCat ? activeCat.name : 'Filtro activo';
      el.activeFilterBadge.hidden = false;
    } else {
      el.activeFilterBadge.hidden = true;
    }

    el.filterWallet.replaceChildren();
    const allWalletOpt = document.createElement('option');
    allWalletOpt.value = 'all';
    allWalletOpt.textContent = 'Todos los bolsillos';
    el.filterWallet.appendChild(allWalletOpt);
    for (const pm of Core.PAYMENT_METHODS) {
      const opt = document.createElement('option');
      opt.value = pm.id;
      opt.textContent = pm.name;
      el.filterWallet.appendChild(opt);
    }
    el.filterWallet.value = ui.filterWallet;
  }

  async function loadDemoTransactions() {
    const demoTxs = Core.createDemoTransactions(Core.getTodayISO());
    if (ui.mode === 'cloud') {
      try {
        await apiRequest('/api/state', {
          method: 'POST',
          body: JSON.stringify({ mode: 'merge', categories: [], transactions: demoTxs }),
        });
        await refreshCloudState();
        ui.selectedMonth = Core.getMonthKey(Core.getTodayISO());
        renderAll();
        showToast('Datos de ejemplo cargados en tu cuenta');
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    ui.state = { ...ui.state, transactions: demoTxs };
    ui.selectedMonth = Core.getMonthKey(Core.getTodayISO());
    persistLocalIfNeeded();
    renderAll();
    showToast('Datos de ejemplo cargados');
  }

  function renderTransactionsList() {
    const filtered = Core.filterTransactions(ui.state.transactions, {
      monthKey: ui.selectedMonth,
      type: ui.filterType,
      categoryId: ui.filterCategoryId,
      status: ui.filterStatus,
      paymentMethod: ui.filterWallet,
      search: ui.filterSearch,
      categories: ui.state.categories,
      carryOverPending: true,
    });

    el.historyCountLabel.textContent =
      filtered.length === 1 ? '1 registro' : `${filtered.length} registros`;

    el.transactionsList.replaceChildren();

    if (filtered.length === 0) {
      const box = document.createElement('div');
      box.className = 'empty-state';

      const title = document.createElement('p');
      title.className = 'empty-state-title';

      const desc = document.createElement('p');
      desc.className = 'empty-state-desc';

      if (ui.state.transactions.length === 0) {
        title.textContent = 'Aún no tienes movimientos guardados';
        desc.textContent =
          'Registra tu primer gasto o ingreso a la izquierda, o carga datos de ejemplo para probar la app.';
        box.appendChild(title);
        box.appendChild(desc);

        const demoBtn = document.createElement('button');
        demoBtn.type = 'button';
        demoBtn.className = 'btn-demo';
        demoBtn.textContent = 'Cargar datos de ejemplo';
        demoBtn.addEventListener('click', loadDemoTransactions);
        box.appendChild(demoBtn);
      } else {
        title.textContent = 'No hay movimientos con estos filtros';
        desc.textContent = 'Prueba cambiando el mes, la búsqueda o limpiando los filtros.';
        box.appendChild(title);
        box.appendChild(desc);
      }

      el.transactionsList.appendChild(box);
      return;
    }

    const catMap = new Map(ui.state.categories.map((c) => [c.id, c]));
    const pmMap = new Map(Core.PAYMENT_METHODS.map((p) => [p.id, p]));
    const groups = Core.groupTransactionsByDate(filtered);
    const localToday = Core.getTodayISO();

    for (const group of groups) {
      const section = document.createElement('div');

      const header = document.createElement('h3');
      header.className = 'day-group-title';
      header.textContent = Core.formatDayHeader(group.date, localToday);
      section.appendChild(header);

      const list = document.createElement('div');
      list.className = 'day-items';

      for (const tx of group.items) {
        const cat = catMap.get(tx.categoryId) || {
          name: 'Sin categoría',
          color: '#64748B',
          icon: 'tag',
        };

        const isPending = Core.normalizeStatus(tx.status) === 'pending';
        const row = document.createElement('div');
        row.className = `tx-row${isPending ? ' is-pending' : ''}`;

        const left = document.createElement('div');
        left.className = 'tx-left';

        const iconBox = document.createElement('span');
        iconBox.className = 'tx-icon';
        iconBox.style.backgroundColor = cat.color;
        iconBox.appendChild(createIconSvg(cat.icon, 17));

        const info = document.createElement('div');
        info.className = 'tx-info';

        const title = document.createElement('p');
        title.className = 'tx-title';
        title.textContent = tx.note ? tx.note : cat.name;

        if (isPending) {
          if (ui.selectedMonth !== 'all' && Core.getMonthKey(tx.date) < ui.selectedMonth) {
            const carryBadge = document.createElement('span');
            carryBadge.className = 'carryover-badge';
            carryBadge.textContent = `De ${Core.formatShortMonth(tx.date)}`;
            title.appendChild(carryBadge);
          }

          const due = Core.getDueInfo(tx.date, localToday);
          if (due.label) {
            const dueBadge = document.createElement('span');
            dueBadge.className = `due-badge is-${due.level}`;
            dueBadge.textContent = due.label;
            title.appendChild(dueBadge);
          }
        }

        const pm = pmMap.get(Core.normalizePaymentMethod(tx.paymentMethod));
        const sub = document.createElement('p');
        sub.className = 'tx-sub';
        sub.textContent = tx.note ? cat.name : tx.type === 'income' ? 'Ingreso' : 'Gasto';
        if (pm) {
          const walletTag = document.createElement('span');
          walletTag.className = 'tx-wallet-tag';
          walletTag.textContent = `· ${pm.name}`;
          sub.appendChild(walletTag);
        }

        info.appendChild(title);
        info.appendChild(sub);

        left.appendChild(iconBox);
        left.appendChild(info);

        const right = document.createElement('div');
        right.className = 'tx-right';

        const amount = document.createElement('span');
        amount.className = `tx-amount ${tx.type === 'income' ? 'is-income' : 'is-expense'}`;
        amount.textContent = Core.formatCOP(tx.type === 'income' ? tx.amount : -tx.amount, {
          showSign: true,
        });

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'icon-btn';
        editBtn.title = 'Editar movimiento';
        editBtn.setAttribute('aria-label', 'Editar movimiento');
        editBtn.appendChild(createIconSvg('pencil', 15));
        editBtn.addEventListener('click', () => openEditModal(tx));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'icon-btn';
        delBtn.title = 'Eliminar movimiento';
        delBtn.setAttribute('aria-label', 'Eliminar movimiento');
        delBtn.appendChild(createIconSvg('trash', 15));
        delBtn.addEventListener('click', () => handleDeleteTransaction(tx.id));

        const statusBtn = document.createElement('button');
        statusBtn.type = 'button';
        statusBtn.className = `status-action-btn ${isPending ? 'is-pending' : 'is-executed'}`;
        statusBtn.textContent = isPending ? 'Pendiente' : 'Ejecutado ✓';
        statusBtn.title = isPending ? 'Marcar como ejecutado' : 'Volver a pendiente';
        statusBtn.addEventListener('click', () => handleToggleStatus(tx));

        right.appendChild(amount);
        right.appendChild(editBtn);
        right.appendChild(delBtn);
        right.appendChild(statusBtn);

        row.appendChild(left);
        row.appendChild(right);
        list.appendChild(row);
      }

      section.appendChild(list);
      el.transactionsList.appendChild(section);
    }
  }

  function renderAll() {
    const periodTxs = Core.filterTransactions(ui.state.transactions, {
      monthKey: ui.selectedMonth,
      categories: ui.state.categories,
      carryOverPending: true,
    });

    renderHeaderUser();
    updateLocalImportBanner();
    renderPeriodHeader();
    renderEntryForm();
    renderSummary(periodTxs);
    renderWallets(periodTxs);
    renderFilterControls(periodTxs);
    renderBreakdown(periodTxs);
    renderGoalsCard();
    renderEvolutionCard();
    renderTransactionsList();
  }

  async function refreshCloudState() {
    const data = await apiRequest('/api/state', { method: 'GET' });
    ui.user = data.user;
    ui.state = {
      version: 1,
      categories: data.categories,
      transactions: data.transactions,
      recurringTemplates: Array.isArray(data.recurringTemplates) ? data.recurringTemplates : [],
      budgets: data.budgets && typeof data.budgets === 'object' ? data.budgets : {},
      goalsDebts: Array.isArray(data.goalsDebts) ? data.goalsDebts : [],
    };
  }

  async function enterCloudApp(user) {
    ui.mode = 'cloud';
    ui.user = user;
    el.appLoadingText.textContent = 'Cargando tus movimientos...';
    showScreen('loading');
    try {
      await refreshCloudState();
      showScreen('app');
      renderAll();
    } catch (err) {
      showScreen('auth');
      showFormError(el.authError, err.message);
    }
  }

  async function handleToggleStatus(tx) {
    const prevStatus = Core.normalizeStatus(tx.status);
    const prevDate = tx.date;
    const nextStatus = prevStatus === 'pending' ? 'executed' : 'pending';
    const label = nextStatus === 'executed' ? 'Marcado como ejecutado' : 'Movido a pendiente';

    const isCarriedOver =
      nextStatus === 'executed' &&
      ui.selectedMonth !== 'all' &&
      Core.getMonthKey(prevDate) < ui.selectedMonth;
    const localToday = Core.getTodayISO();
    const paymentDate = isCarriedOver
      ? ui.selectedMonth === Core.getMonthKey(localToday)
        ? localToday
        : `${ui.selectedMonth}-01`
      : null;

    if (ui.mode === 'cloud') {
      try {
        const patchBody = paymentDate
          ? { status: nextStatus, date: paymentDate }
          : { status: nextStatus };
        const data = await apiRequest(`/api/transactions/${encodeURIComponent(tx.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(patchBody),
        });
        ui.state = {
          ...ui.state,
          transactions: ui.state.transactions.map((t) => (t.id === tx.id ? data.transaction : t)),
        };
        renderAll();
        showToast(label, async () => {
          try {
            const undoBody = paymentDate
              ? { status: prevStatus, date: prevDate }
              : { status: prevStatus };
            const undoData = await apiRequest(`/api/transactions/${encodeURIComponent(tx.id)}`, {
              method: 'PATCH',
              body: JSON.stringify(undoBody),
            });
            ui.state = {
              ...ui.state,
              transactions: ui.state.transactions.map((t) =>
                t.id === tx.id ? undoData.transaction : t
              ),
            };
            renderAll();
          } catch (err) {
            showToast(err.message);
          }
        });
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const patch = paymentDate ? { status: nextStatus, date: paymentDate } : { status: nextStatus };
    ui.state = Core.updateTransaction(ui.state, tx.id, patch).state;
    persistLocalIfNeeded();
    renderAll();
    showToast(label, () => {
      const undoPatch = paymentDate ? { status: prevStatus, date: prevDate } : { status: prevStatus };
      ui.state = Core.updateTransaction(ui.state, tx.id, undoPatch).state;
      persistLocalIfNeeded();
      renderAll();
    });
  }

  async function handleDeleteTransaction(txId) {
    const existing = ui.state.transactions.find((t) => t.id === txId);
    if (!existing) return;

    if (ui.mode === 'cloud') {
      try {
        await apiRequest(`/api/transactions/${encodeURIComponent(txId)}`, { method: 'DELETE' });
        ui.state = Core.deleteTransaction(ui.state, txId).state;
        renderAll();
        showToast('Movimiento eliminado', async () => {
          try {
            const data = await apiRequest('/api/transactions', {
              method: 'POST',
              body: JSON.stringify(existing),
            });
            ui.state = Core.restoreTransaction(ui.state, data.transaction);
            renderAll();
          } catch (err) {
            showToast(err.message);
          }
        });
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    const res = Core.deleteTransaction(ui.state, txId);
    ui.state = res.state;
    persistLocalIfNeeded();
    renderAll();

    showToast('Movimiento eliminado', () => {
      ui.state = Core.restoreTransaction(ui.state, res.removed);
      persistLocalIfNeeded();
      renderAll();
    });
  }

  function populateEditCategories(type, selectedCatId) {
    el.editCategory.replaceChildren();
    const cats = getCategoriesByType(type);
    for (const cat of cats) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.name;
      el.editCategory.appendChild(opt);
    }
    if (cats.some((c) => c.id === selectedCatId)) {
      el.editCategory.value = selectedCatId;
    } else if (cats[0]) {
      el.editCategory.value = cats[0].id;
    }
  }

  function updateEditTypeUI(type) {
    ui.editType = type;
    document.querySelectorAll('[data-edit-type]').forEach((btn) => {
      const active = btn.dataset.editType === type;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-expense', active && type === 'expense');
      btn.classList.toggle('is-income', active && type === 'income');
    });
  }

  function updateEditStatusUI(status) {
    ui.editStatus = Core.normalizeStatus(status);
    document.querySelectorAll('[data-edit-status]').forEach((btn) => {
      const active = btn.dataset.editStatus === ui.editStatus;
      btn.classList.toggle('is-active', active);
    });
  }

  function openEditModal(tx) {
    showFormError(el.editFormError, '');
    el.editTxId.value = tx.id;
    el.editAmount.value = Core.formatAmountInput(tx.amount);
    el.editNote.value = tx.note || '';
    el.editDate.value = tx.date;
    updateEditTypeUI(tx.type);
    updateEditStatusUI(tx.status);
    populateEditCategories(tx.type, tx.categoryId);
    populateWalletSelect(el.editWallet, tx.paymentMethod);
    populateGoalSelect(el.editGoal, el.editGoalGroup, tx.goalId || '');
    openModal('editModal');
  }

  function renderBudgetsModal() {
    showFormError(el.budgetsFormError, '');
    el.budgetsList.replaceChildren();
    const expenseCats = getCategoriesByType('expense');
    const budgets = ui.state.budgets || {};

    for (const cat of expenseCats) {
      const row = document.createElement('div');
      row.className = 'budget-row';

      const labelWrap = document.createElement('label');
      labelWrap.className = 'budget-cat-label';
      labelWrap.htmlFor = `budget_${cat.id}`;

      const badge = document.createElement('span');
      badge.className = 'cat-icon-badge';
      badge.style.backgroundColor = cat.color;
      badge.appendChild(createIconSvg(cat.icon, 14));

      const name = document.createElement('span');
      name.textContent = cat.name;

      labelWrap.appendChild(badge);
      labelWrap.appendChild(name);

      const box = document.createElement('div');
      box.className = 'amount-box amount-box-compact';

      const prefix = document.createElement('span');
      prefix.className = 'currency-prefix';
      prefix.textContent = '$';

      const input = document.createElement('input');
      input.id = `budget_${cat.id}`;
      input.type = 'text';
      input.inputMode = 'numeric';
      input.autocomplete = 'off';
      input.placeholder = 'Sin tope';
      input.dataset.budgetCategoryId = cat.id;
      input.value = budgets[cat.id] ? Core.formatAmountInput(budgets[cat.id]) : '';
      input.addEventListener('input', () => {
        input.value = Core.formatAmountInput(input.value);
      });

      box.appendChild(prefix);
      box.appendChild(input);
      row.appendChild(labelWrap);
      row.appendChild(box);
      el.budgetsList.appendChild(row);
    }
  }

  function renderGoalsModal() {
    document.querySelectorAll('[data-goal-kind]').forEach((btn) => {
      const active = btn.dataset.goalKind === ui.goalKind;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-expense', active && ui.goalKind === 'debt');
      btn.classList.toggle('is-income', active && ui.goalKind === 'goal');
    });

    el.goalInstallmentsRow.hidden = ui.goalKind !== 'debt';
    el.goalSubmitBtn.textContent = ui.goalKind === 'debt' ? 'Guardar deuda' : 'Guardar meta';

    el.goalsModalList.replaceChildren();
    const goals = Core.computeGoalsProgress(ui.state.goalsDebts || [], ui.state.transactions);
    if (goals.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'card-subtitle';
      empty.textContent = 'Aún no tienes deudas ni metas registradas.';
      el.goalsModalList.appendChild(empty);
      return;
    }

    for (const g of goals) {
      const row = document.createElement('div');
      row.className = 'custom-cat-row';

      const info = document.createElement('div');
      info.className = 'recurring-info';

      const title = document.createElement('p');
      title.className = 'recurring-title';
      title.textContent = `${g.kind === 'debt' ? 'Deuda' : 'Meta'}: ${g.title}`;

      const sub = document.createElement('p');
      sub.className = 'recurring-meta';
      sub.textContent = `${Core.formatCOP(g.paidAmount)} / ${Core.formatCOP(g.targetAmount)} (${g.percentage}%)`;

      info.appendChild(title);
      info.appendChild(sub);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.title = 'Eliminar';
      delBtn.setAttribute('aria-label', `Eliminar ${g.title}`);
      delBtn.appendChild(createIconSvg('trash', 15));
      delBtn.addEventListener('click', async () => {
        showFormError(el.goalFormError, '');
        if (ui.mode === 'cloud') {
          try {
            await apiRequest(`/api/goals/${encodeURIComponent(g.id)}`, { method: 'DELETE' });
            ui.state = Core.deleteGoalOrDebt(ui.state, g.id);
            renderGoalsModal();
            renderAll();
            showToast(`"${g.title}" eliminado`);
          } catch (err) {
            showFormError(el.goalFormError, err.message);
          }
          return;
        }

        ui.state = Core.deleteGoalOrDebt(ui.state, g.id);
        persistLocalIfNeeded();
        renderGoalsModal();
        renderAll();
        showToast(`"${g.title}" eliminado`);
      });

      row.appendChild(info);
      row.appendChild(delBtn);
      el.goalsModalList.appendChild(row);
    }
  }

  function populateRecurringCategories(type) {
    el.recCategory.replaceChildren();
    const cats = getCategoriesByType(type);
    for (const cat of cats) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.name;
      el.recCategory.appendChild(opt);
    }
  }

  function renderRecurringModal() {
    document.querySelectorAll('[data-rec-type]').forEach((btn) => {
      const active = btn.dataset.recType === ui.recType;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-expense', active && ui.recType === 'expense');
      btn.classList.toggle('is-income', active && ui.recType === 'income');
    });

    populateRecurringCategories(ui.recType);
    populateWalletSelect(el.recWallet, el.recWallet.value || 'efectivo');
    populateGoalSelect(el.recGoal, el.recGoalGroup, el.recGoal.value || '');

    const templates = Array.isArray(ui.state.recurringTemplates) ? ui.state.recurringTemplates : [];
    const totalExp = templates
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    const totalInc = templates
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);

    if (templates.length > 0) {
      const parts = [];
      if (totalExp > 0) parts.push(`Gastos: ${Core.formatCOP(totalExp)}`);
      if (totalInc > 0) parts.push(`Ingresos: ${Core.formatCOP(totalInc)}`);
      el.recurringTotals.textContent = parts.join(' · ');
    } else {
      el.recurringTotals.textContent = '';
    }

    const targetMonth =
      ui.selectedMonth === 'all' ? Core.getMonthKey(Core.getTodayISO()) : ui.selectedMonth;
    el.btnGenerateRecurringMonth.textContent = `Generar pendientes para ${Core.formatMonthLabel(targetMonth)}`;
    el.btnGenerateRecurringMonth.hidden = templates.length === 0;

    el.recurringList.replaceChildren();
    if (templates.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'card-subtitle';
      empty.textContent =
        'Todavía no has guardado fijos. Agrega tu arriendo, servicios, cuotas o salario.';
      el.recurringList.appendChild(empty);
      return;
    }

    const catMap = new Map(ui.state.categories.map((c) => [c.id, c]));
    for (const tpl of templates) {
      const cat = catMap.get(tpl.categoryId) || { name: 'Sin categoría', color: '#64748B', icon: 'tag' };
      const row = document.createElement('div');
      row.className = 'recurring-row';

      const left = document.createElement('div');
      left.className = 'tx-left';

      const badge = document.createElement('span');
      badge.className = 'cat-icon-badge';
      badge.style.backgroundColor = cat.color;
      badge.appendChild(createIconSvg(cat.icon, 14));

      const info = document.createElement('div');
      info.className = 'recurring-info';

      const title = document.createElement('p');
      title.className = 'recurring-title';
      title.textContent = tpl.note;

      const meta = document.createElement('p');
      meta.className = 'recurring-meta';
      meta.textContent = `Día ${tpl.dayOfMonth} · ${cat.name}`;

      info.appendChild(title);
      info.appendChild(meta);
      left.appendChild(badge);
      left.appendChild(info);

      const right = document.createElement('div');
      right.className = 'recurring-right';

      const amount = document.createElement('span');
      amount.className = `tx-amount ${tpl.type === 'income' ? 'is-income' : 'is-expense'}`;
      amount.textContent = Core.formatCOP(tpl.type === 'income' ? tpl.amount : -tpl.amount, {
        showSign: true,
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.title = 'Eliminar fijo';
      delBtn.setAttribute('aria-label', `Eliminar ${tpl.note}`);
      delBtn.appendChild(createIconSvg('trash', 15));
      delBtn.addEventListener('click', async () => {
        if (ui.mode === 'cloud') {
          try {
            await apiRequest(`/api/recurring/${encodeURIComponent(tpl.id)}`, { method: 'DELETE' });
            ui.state = Core.deleteRecurringTemplate(ui.state, tpl.id);
            renderRecurringModal();
            renderAll();
            showToast(`Fijo "${tpl.note}" eliminado`);
          } catch (err) {
            showFormError(el.recFormError, err.message);
          }
          return;
        }

        ui.state = Core.deleteRecurringTemplate(ui.state, tpl.id);
        persistLocalIfNeeded();
        renderRecurringModal();
        renderAll();
        showToast(`Fijo "${tpl.note}" eliminado`);
      });

      right.appendChild(amount);
      right.appendChild(delBtn);

      row.appendChild(left);
      row.appendChild(right);
      el.recurringList.appendChild(row);
    }
  }

  async function handleGenerateRecurringMonth() {
    const targetMonth =
      ui.selectedMonth === 'all' ? Core.getMonthKey(Core.getTodayISO()) : ui.selectedMonth;
    const monthLabel = Core.formatMonthLabel(targetMonth);

    if (ui.mode === 'cloud') {
      try {
        const data = await apiRequest('/api/recurring-generate', {
          method: 'POST',
          body: JSON.stringify({ monthKey: targetMonth }),
        });
        await refreshCloudState();
        closeModal('recurringModal');
        renderAll();
        if (data.created.length === 0) {
          showToast(`Todos tus fijos ya estaban cargados en ${monthLabel}`);
        } else {
          showToast(`${data.created.length} pendientes generados para ${monthLabel}`);
        }
      } catch (err) {
        showToast(err.message);
      }
      return;
    }

    try {
      const res = Core.generateRecurringForMonth(ui.state, targetMonth);
      ui.state = res.state;
      persistLocalIfNeeded();
      closeModal('recurringModal');
      renderAll();
      if (res.created.length === 0) {
        showToast(`Todos tus fijos ya estaban cargados en ${monthLabel}`);
      } else {
        showToast(`${res.created.length} pendientes generados para ${monthLabel}`);
      }
    } catch (err) {
      showToast(err.message);
    }
  }

  function renderCategoriesModal() {
    document.querySelectorAll('[data-cat-type]').forEach((btn) => {
      const active = btn.dataset.catType === ui.newCatType;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-expense', active && ui.newCatType === 'expense');
      btn.classList.toggle('is-income', active && ui.newCatType === 'income');
    });

    el.colorSwatches.replaceChildren();
    for (const hex of COLOR_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.backgroundColor = hex;
      btn.setAttribute('aria-label', `Color ${hex}`);
      btn.setAttribute('aria-checked', String(hex === ui.newCatColor));
      if (hex === ui.newCatColor) btn.classList.add('is-selected');
      btn.addEventListener('click', () => {
        ui.newCatColor = hex;
        renderCategoriesModal();
      });
      el.colorSwatches.appendChild(btn);
    }

    el.customCategoriesList.replaceChildren();
    const customCats = ui.state.categories.filter((c) => !c.isDefault);
    if (customCats.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'card-subtitle';
      empty.textContent = 'Todavía no has creado categorías personalizadas.';
      el.customCategoriesList.appendChild(empty);
      return;
    }

    for (const cat of customCats) {
      const row = document.createElement('div');
      row.className = 'custom-cat-row';

      const meta = document.createElement('div');
      meta.className = 'custom-cat-meta';

      const badge = document.createElement('span');
      badge.className = 'cat-icon-badge';
      badge.style.backgroundColor = cat.color;
      badge.appendChild(createIconSvg(cat.icon, 14));

      const name = document.createElement('span');
      name.textContent = cat.name;

      const typeTag = document.createElement('span');
      typeTag.className = 'custom-cat-type';
      typeTag.textContent = cat.type === 'income' ? '(Ingreso)' : '(Gasto)';

      meta.appendChild(badge);
      meta.appendChild(name);
      meta.appendChild(typeTag);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn';
      delBtn.title = 'Eliminar categoría';
      delBtn.setAttribute('aria-label', `Eliminar ${cat.name}`);
      delBtn.appendChild(createIconSvg('trash', 15));
      delBtn.addEventListener('click', async () => {
        showFormError(el.catFormError, '');
        if (ui.mode === 'cloud') {
          try {
            await apiRequest(`/api/categories/${encodeURIComponent(cat.id)}`, { method: 'DELETE' });
            ui.state = {
              ...ui.state,
              categories: ui.state.categories.filter((c) => c.id !== cat.id),
            };
            renderCategoriesModal();
            renderAll();
            showToast(`Categoría "${cat.name}" eliminada`);
          } catch (err) {
            showFormError(el.catFormError, err.message);
          }
          return;
        }

        try {
          ui.state = Core.deleteCategory(ui.state, cat.id);
          persistLocalIfNeeded();
          renderCategoriesModal();
          renderAll();
          showToast(`Categoría "${cat.name}" eliminada`);
        } catch (err) {
          showFormError(el.catFormError, err.message);
        }
      });

      row.appendChild(meta);
      row.appendChild(delBtn);
      el.customCategoriesList.appendChild(row);
    }
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function renderAuthView() {
    const isSignup = ui.authTab === 'signup';
    el.tabLogin.classList.toggle('is-active', !isSignup);
    el.tabLogin.setAttribute('aria-selected', String(!isSignup));
    el.tabSignup.classList.toggle('is-active', isSignup);
    el.tabSignup.setAttribute('aria-selected', String(isSignup));
    el.authNameGroup.hidden = !isSignup;
    el.btnForgotPassword.hidden = isSignup;
    el.authPassword.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
    el.authSubmitBtn.textContent = isSignup ? 'Crear mi cuenta' : 'Entrar';
  }

  function renderAuthSettings(settings) {
    ui.identitySettings = settings;
    const disableSignup = Boolean(settings?.disableSignup);
    el.tabSignup.hidden = disableSignup;
    if (disableSignup && ui.authTab === 'signup') {
      ui.authTab = 'login';
    }
    renderAuthView();

    el.oauthProviders.replaceChildren();
    const providers = settings?.providers || {};
    const activeOAuth = Object.keys(providers).filter(
      (key) => key !== 'email' && Boolean(providers[key])
    );

    if (activeOAuth.length === 0) {
      el.oauthSection.hidden = true;
      return;
    }

    el.oauthSection.hidden = false;
    for (const provider of activeOAuth) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary oauth-btn';
      btn.textContent = `Continuar con ${PROVIDER_LABELS[provider] || provider}`;
      btn.addEventListener('click', () => {
        oauthLogin(provider);
      });
      el.oauthProviders.appendChild(btn);
    }
  }

  function wireEvents() {
    el.txDate.value = todayISO;

    const bindAmountFormatting = (inputEl) => {
      inputEl.addEventListener('input', () => {
        inputEl.value = Core.formatAmountInput(inputEl.value);
      });
    };
    bindAmountFormatting(el.txAmount);
    bindAmountFormatting(el.editAmount);
    bindAmountFormatting(el.recAmount);
    bindAmountFormatting(el.goalTarget);
    bindAmountFormatting(el.goalInitialPaid);
    bindAmountFormatting(el.goalMonthlyAmount);

    // Theme toggles (main + auth)
    const toggleThemeHandler = () => {
      const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark', true);
    };
    if (el.btnToggleTheme) el.btnToggleTheme.addEventListener('click', toggleThemeHandler);
    if (el.btnAuthTheme) el.btnAuthTheme.addEventListener('click', toggleThemeHandler);

    // Auth tabs
    document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.authTab = btn.dataset.authTab;
        showFormError(el.authError, '');
        el.authInfo.hidden = true;
        renderAuthView();
      });
    });

    // Auth submit (login / signup)
    el.authForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.authError, '');
      el.authInfo.hidden = true;

      const email = el.authEmail.value.trim();
      const password = el.authPassword.value;
      const fullName = el.authName.value.trim();

      if (!email || !password) {
        showFormError(el.authError, 'Escribe tu correo y contraseña.');
        return;
      }
      if (password.length < 6) {
        showFormError(el.authError, 'La contraseña debe tener al menos 6 caracteres.');
        return;
      }

      el.authSubmitBtn.disabled = true;
      try {
        if (ui.authTab === 'signup') {
          const signedUpUser = await signup(email, password, fullName ? { full_name: fullName } : undefined);
          const sessionUser = await getUser();
          if (sessionUser) {
            await enterCloudApp(sessionUser);
            return;
          }
          if (signedUpUser) {
            el.authInfo.textContent =
              '¡Cuenta creada! Revisa tu correo para confirmar tu cuenta y luego inicia sesión.';
            el.authInfo.hidden = false;
            ui.authTab = 'login';
            renderAuthView();
          }
        } else {
          const loggedUser = await login(email, password);
          await enterCloudApp(loggedUser);
        }
      } catch (err) {
        showFormError(el.authError, translateAuthError(err));
      } finally {
        el.authSubmitBtn.disabled = false;
      }
    });

    // Password recovery request
    el.btnForgotPassword.addEventListener('click', async () => {
      showFormError(el.authError, '');
      el.authInfo.hidden = true;
      const email = el.authEmail.value.trim();
      if (!email) {
        showFormError(el.authError, 'Escribe primero tu correo para enviarte el enlace de recuperación.');
        el.authEmail.focus();
        return;
      }
      try {
        await requestPasswordRecovery(email);
        el.authInfo.textContent =
          'Si existe una cuenta con ese correo, te enviamos un enlace para restablecer tu contraseña.';
        el.authInfo.hidden = false;
      } catch (err) {
        showFormError(el.authError, translateAuthError(err));
      }
    });

    // Accept invite form
    el.inviteForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.inviteError, '');
      const password = el.invitePassword.value;
      if (password.length < 6) {
        showFormError(el.inviteError, 'La contraseña debe tener al menos 6 caracteres.');
        return;
      }
      el.inviteSubmitBtn.disabled = true;
      try {
        const user = await acceptInvite(ui.inviteToken, password);
        el.inviteForm.hidden = true;
        el.authForm.hidden = false;
        el.authTabs.hidden = false;
        await enterCloudApp(user);
      } catch (err) {
        showFormError(el.inviteError, translateAuthError(err));
      } finally {
        el.inviteSubmitBtn.disabled = false;
      }
    });

    // Complete password recovery form
    el.recoveryForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.recoveryError, '');
      const password = el.recoveryPassword.value;
      if (password.length < 6) {
        showFormError(el.recoveryError, 'La contraseña debe tener al menos 6 caracteres.');
        return;
      }
      el.recoverySubmitBtn.disabled = true;
      try {
        const user = await updateUser({ password });
        el.recoveryForm.hidden = true;
        el.authForm.hidden = false;
        el.authTabs.hidden = false;
        await enterCloudApp(user);
      } catch (err) {
        showFormError(el.recoveryError, translateAuthError(err));
      } finally {
        el.recoverySubmitBtn.disabled = false;
      }
    });

    // Logout
    el.btnLogout.addEventListener('click', async () => {
      try {
        await logout();
      } catch {
        // Ignore logout errors
      }
      ui.user = null;
      ui.state = Core.createInitialState();
      el.authPassword.value = '';
      showFormError(el.authError, '');
      el.authInfo.hidden = true;
      showScreen('auth');
    });

    // Local-to-cloud 1-click import banner
    el.btnImportLocalToCloud.addEventListener('click', async () => {
      const local = loadLocalState();
      if (local.transactions.length === 0) return;
      el.btnImportLocalToCloud.disabled = true;
      try {
        await apiRequest('/api/state', {
          method: 'POST',
          body: JSON.stringify({
            mode: 'merge',
            categories: local.categories.filter((c) => !c.isDefault),
            transactions: local.transactions,
            recurringTemplates: local.recurringTemplates || [],
            budgets: local.budgets || {},
            goalsDebts: local.goalsDebts || [],
          }),
        });
        await refreshCloudState();
        renderAll();
        showToast(`${local.transactions.length} movimientos subidos a tu cuenta`);
      } catch (err) {
        showToast(err.message);
      } finally {
        el.btnImportLocalToCloud.disabled = false;
      }
    });

    el.btnDismissLocalImport.addEventListener('click', () => {
      try {
        window.localStorage.setItem(IMPORT_DISMISSED_KEY, '1');
      } catch {
        // Ignore
      }
      el.localImportBanner.hidden = true;
    });

    // Quick amount chips
    document.querySelectorAll('[data-add-amount]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.addAmount || 0);
        const current = Core.parseCOPInput(el.txAmount.value);
        el.txAmount.value = Core.formatAmountInput(current + delta);
        el.txAmount.focus();
      });
    });

    el.btnClearAmount.addEventListener('click', () => {
      el.txAmount.value = '';
      el.txAmount.focus();
    });

    // Quick date buttons
    document.querySelectorAll('[data-quick-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.txDate.value =
          btn.dataset.quickDate === 'yesterday' ? Core.getYesterdayISO() : Core.getTodayISO();
      });
    });

    // Entry type toggle
    document.querySelectorAll('[data-tx-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.entryType = btn.dataset.txType;
        showFormError(el.txFormError, '');
        renderEntryForm();
      });
    });

    // Submit new transaction
    el.txForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.txFormError, '');

      const amount = Core.parseCOPInput(el.txAmount.value);
      const payload = {
        type: ui.entryType,
        amount,
        categoryId: ui.entryCategoryId,
        note: el.txNote.value,
        date: el.txDate.value,
        status: el.txPending && el.txPending.checked ? 'pending' : 'executed',
        paymentMethod: ui.entryWallet,
        goalId: el.txGoalSelect ? el.txGoalSelect.value || null : null,
      };

      if (ui.mode === 'cloud') {
        try {
          Core.addTransaction(ui.state, payload);
        } catch (err) {
          showFormError(el.txFormError, err.message);
          return;
        }

        el.txSubmitBtn.disabled = true;
        try {
          const data = await apiRequest('/api/transactions', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          const tx = data.transaction;
          ui.state = Core.restoreTransaction(ui.state, tx);
          const txMonth = Core.getMonthKey(tx.date);
          if (ui.selectedMonth !== 'all' && txMonth !== ui.selectedMonth) {
            ui.selectedMonth = txMonth;
          }
          el.txAmount.value = '';
          el.txNote.value = '';
          ui.entryGoalId = '';
          if (el.txGoalSelect) el.txGoalSelect.value = '';
          if (el.txPending) el.txPending.checked = false;
          renderAll();

          showToast(
            `${tx.type === 'expense' ? 'Gasto' : 'Ingreso'} de ${Core.formatCOP(tx.amount)} ${tx.status === 'pending' ? 'guardado como pendiente' : 'guardado'}`,
            async () => {
              try {
                await apiRequest(`/api/transactions/${encodeURIComponent(tx.id)}`, { method: 'DELETE' });
                ui.state = Core.deleteTransaction(ui.state, tx.id).state;
                renderAll();
              } catch (err) {
                showToast(err.message);
              }
            }
          );
        } catch (err) {
          showFormError(el.txFormError, err.message);
        } finally {
          el.txSubmitBtn.disabled = false;
        }
        return;
      }

      try {
        const res = Core.addTransaction(ui.state, payload);
        ui.state = res.state;
        const txMonth = Core.getMonthKey(res.transaction.date);
        if (ui.selectedMonth !== 'all' && txMonth !== ui.selectedMonth) {
          ui.selectedMonth = txMonth;
        }
        persistLocalIfNeeded();

        el.txAmount.value = '';
        el.txNote.value = '';
        ui.entryGoalId = '';
        if (el.txGoalSelect) el.txGoalSelect.value = '';
        if (el.txPending) el.txPending.checked = false;
        renderAll();

        const addedId = res.transaction.id;
        showToast(
          `${res.transaction.type === 'expense' ? 'Gasto' : 'Ingreso'} de ${Core.formatCOP(res.transaction.amount)} ${res.transaction.status === 'pending' ? 'guardado como pendiente' : 'guardado'}`,
          () => {
            ui.state = Core.deleteTransaction(ui.state, addedId).state;
            persistLocalIfNeeded();
            renderAll();
          }
        );
      } catch (err) {
        showFormError(el.txFormError, err.message);
      }
    });

    // Period switcher
    el.btnPrevMonth.addEventListener('click', () => {
      if (ui.selectedMonth === 'all') return;
      ui.selectedMonth = Core.shiftMonth(ui.selectedMonth, -1);
      renderAll();
    });

    el.btnNextMonth.addEventListener('click', () => {
      if (ui.selectedMonth === 'all') return;
      ui.selectedMonth = Core.shiftMonth(ui.selectedMonth, 1);
      renderAll();
    });

    el.btnCurrentMonth.addEventListener('click', () => {
      ui.selectedMonth = Core.getMonthKey(Core.getTodayISO());
      renderAll();
    });

    el.btnToggleAllMonths.addEventListener('click', () => {
      ui.selectedMonth =
        ui.selectedMonth === 'all' ? Core.getMonthKey(Core.getTodayISO()) : 'all';
      renderAll();
    });

    // Breakdown toggle
    document.querySelectorAll('[data-breakdown-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.breakdownType = btn.dataset.breakdownType;
        renderAll();
      });
    });

    // History filters
    el.filterSearch.addEventListener('input', () => {
      ui.filterSearch = el.filterSearch.value;
      renderTransactionsList();
    });

    document.querySelectorAll('[data-filter-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filterType = btn.dataset.filterType;
        renderAll();
      });
    });

    document.querySelectorAll('[data-filter-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filterStatus = btn.dataset.filterStatus;
        renderAll();
      });
    });

    el.btnQuickGenerateRecurring.addEventListener('click', handleGenerateRecurringMonth);

    el.dueAlertPill.addEventListener('click', () => {
      ui.filterStatus = 'pending';
      renderAll();
      el.transactionsList.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    el.filterWallet.addEventListener('change', () => {
      ui.filterWallet = el.filterWallet.value;
      renderAll();
    });

    el.filterCategory.addEventListener('change', () => {
      ui.filterCategoryId = el.filterCategory.value;
      renderAll();
    });

    el.btnClearCategoryFilter.addEventListener('click', () => {
      ui.filterCategoryId = 'all';
      renderAll();
    });

    // Edit modal
    document.querySelectorAll('[data-edit-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextType = btn.dataset.editType;
        updateEditTypeUI(nextType);
        populateEditCategories(nextType, el.editCategory.value);
      });
    });

    document.querySelectorAll('[data-edit-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateEditStatusUI(btn.dataset.editStatus);
      });
    });

    el.editForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.editFormError, '');

      const txId = el.editTxId.value;
      const patch = {
        type: ui.editType,
        amount: Core.parseCOPInput(el.editAmount.value),
        categoryId: el.editCategory.value,
        note: el.editNote.value,
        date: el.editDate.value,
        status: ui.editStatus,
        paymentMethod: el.editWallet.value,
        goalId: el.editGoal ? el.editGoal.value || null : null,
      };

      if (ui.mode === 'cloud') {
        try {
          Core.updateTransaction(ui.state, txId, patch);
          const data = await apiRequest(`/api/transactions/${encodeURIComponent(txId)}`, {
            method: 'PUT',
            body: JSON.stringify(patch),
          });
          ui.state = {
            ...ui.state,
            transactions: ui.state.transactions.map((t) => (t.id === txId ? data.transaction : t)),
          };
          closeModal('editModal');
          renderAll();
          showToast('Movimiento actualizado');
        } catch (err) {
          showFormError(el.editFormError, err.message);
        }
        return;
      }

      try {
        const res = Core.updateTransaction(ui.state, txId, patch);
        ui.state = res.state;
        persistLocalIfNeeded();
        closeModal('editModal');
        renderAll();
        showToast('Movimiento actualizado');
      } catch (err) {
        showFormError(el.editFormError, err.message);
      }
    });

    // Recurring modal
    el.btnOpenRecurring.addEventListener('click', () => {
      showFormError(el.recFormError, '');
      renderRecurringModal();
      openModal('recurringModal');
    });

    document.querySelectorAll('[data-rec-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.recType = btn.dataset.recType;
        showFormError(el.recFormError, '');
        renderRecurringModal();
      });
    });

    el.recurringForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.recFormError, '');

      const payload = {
        type: ui.recType,
        amount: Core.parseCOPInput(el.recAmount.value),
        categoryId: el.recCategory.value,
        note: el.recNote.value,
        dayOfMonth: Number(el.recDay.value || 1),
        paymentMethod: el.recWallet.value,
        goalId: el.recGoal ? el.recGoal.value || null : null,
      };

      if (ui.mode === 'cloud') {
        try {
          Core.addRecurringTemplate(ui.state, payload);
        } catch (err) {
          showFormError(el.recFormError, err.message);
          return;
        }

        el.recSubmitBtn.disabled = true;
        try {
          const data = await apiRequest('/api/recurring', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          ui.state = {
            ...ui.state,
            recurringTemplates: [...(ui.state.recurringTemplates || []), data.template],
          };
          el.recNote.value = '';
          el.recAmount.value = '';
          renderRecurringModal();
          renderAll();
          showToast(`Fijo "${data.template.note}" guardado`);
        } catch (err) {
          showFormError(el.recFormError, err.message);
        } finally {
          el.recSubmitBtn.disabled = false;
        }
        return;
      }

      try {
        const res = Core.addRecurringTemplate(ui.state, payload);
        ui.state = res.state;
        persistLocalIfNeeded();
        el.recNote.value = '';
        el.recAmount.value = '';
        renderRecurringModal();
        renderAll();
        showToast(`Fijo "${res.template.note}" guardado`);
      } catch (err) {
        showFormError(el.recFormError, err.message);
      }
    });

    el.btnGenerateRecurringMonth.addEventListener('click', handleGenerateRecurringMonth);

    // Budgets modal
    el.btnOpenBudgets.addEventListener('click', () => {
      renderBudgetsModal();
      openModal('budgetsModal');
    });

    el.budgetsForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.budgetsFormError, '');

      const inputs = Array.from(el.budgetsList.querySelectorAll('input[data-budget-category-id]'));
      const currentBudgets = ui.state.budgets || {};
      const updates = [];

      for (const input of inputs) {
        const catId = input.dataset.budgetCategoryId;
        const nextLimit = Core.parseCOPInput(input.value);
        const prevLimit = Number(currentBudgets[catId] || 0);
        if (nextLimit !== prevLimit) {
          updates.push({ catId, nextLimit });
        }
      }

      if (updates.length === 0) {
        closeModal('budgetsModal');
        return;
      }

      if (ui.mode === 'cloud') {
        el.budgetsSaveBtn.disabled = true;
        try {
          for (const u of updates) {
            await apiRequest(`/api/budgets/${encodeURIComponent(u.catId)}`, {
              method: 'PUT',
              body: JSON.stringify({ monthlyLimit: u.nextLimit }),
            });
            ui.state = Core.setCategoryBudget(ui.state, u.catId, u.nextLimit);
          }
          closeModal('budgetsModal');
          renderAll();
          showToast('Topes mensuales actualizados');
        } catch (err) {
          showFormError(el.budgetsFormError, err.message);
        } finally {
          el.budgetsSaveBtn.disabled = false;
        }
        return;
      }

      try {
        for (const u of updates) {
          ui.state = Core.setCategoryBudget(ui.state, u.catId, u.nextLimit);
        }
        persistLocalIfNeeded();
        closeModal('budgetsModal');
        renderAll();
        showToast('Topes mensuales actualizados');
      } catch (err) {
        showFormError(el.budgetsFormError, err.message);
      }
    });

    // Goals & Debts modal
    const updateGoalMonthlyPlaceholder = () => {
      const suggested = Core.computeGoalScheduledAmount({
        targetAmount: Core.parseCOPInput(el.goalTarget.value),
        initialPaid: Core.parseCOPInput(el.goalInitialPaid.value),
        totalInstallments:
          ui.goalKind === 'debt' && el.goalTotalInst.value
            ? Number(el.goalTotalInst.value)
            : null,
        completedInstallments:
          ui.goalKind === 'debt' && el.goalTotalInst.value
            ? Number(el.goalDoneInst.value || 0)
            : 0,
      });
      el.goalMonthlyAmount.placeholder =
        suggested > 0 ? `Auto (${Core.formatAmountInput(suggested)})` : 'Auto';
    };

    [el.goalTarget, el.goalInitialPaid, el.goalTotalInst, el.goalDoneInst].forEach((input) => {
      input.addEventListener('input', updateGoalMonthlyPlaceholder);
    });

    const openGoals = () => {
      showFormError(el.goalFormError, '');
      updateGoalMonthlyPlaceholder();
      renderGoalsModal();
      openModal('goalsModal');
    };
    el.btnOpenGoals.addEventListener('click', openGoals);
    el.btnManageGoals.addEventListener('click', openGoals);

    document.querySelectorAll('[data-goal-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.goalKind = btn.dataset.goalKind;
        showFormError(el.goalFormError, '');
        renderGoalsModal();
        updateGoalMonthlyPlaceholder();
      });
    });

    el.goalForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.goalFormError, '');

      const targetAmount = Core.parseCOPInput(el.goalTarget.value);
      const initialPaid = Core.parseCOPInput(el.goalInitialPaid.value);
      const totalInstallments =
        ui.goalKind === 'debt' && el.goalTotalInst.value
          ? Number(el.goalTotalInst.value)
          : null;
      const completedInstallments =
        ui.goalKind === 'debt' && el.goalTotalInst.value
          ? Number(el.goalDoneInst.value || 0)
          : 0;

      const createPending = Boolean(el.goalAddPending && el.goalAddPending.checked);
      const alsoCreateRecurring = createPending && Boolean(el.goalAddRecurring && el.goalAddRecurring.checked);
      const scheduledAmount = createPending
        ? Core.computeGoalScheduledAmount({
            targetAmount,
            initialPaid,
            totalInstallments,
            completedInstallments,
            monthlyAmount: Core.parseCOPInput(el.goalMonthlyAmount.value),
          })
        : 0;

      const localToday = Core.getTodayISO();
      const targetMonth = ui.selectedMonth === 'all' ? Core.getMonthKey(localToday) : ui.selectedMonth;
      const pendingDate =
        targetMonth === Core.getMonthKey(localToday) ? localToday : `${targetMonth}-01`;

      const payload = {
        kind: ui.goalKind,
        title: el.goalTitle.value,
        targetAmount,
        initialPaid,
        totalInstallments,
        completedInstallments,
        createPending: createPending && scheduledAmount > 0,
        pendingAmount: scheduledAmount,
        pendingDate,
        pendingPaymentMethod: ui.entryWallet,
        alsoCreateRecurring,
        recurringDay: Number(pendingDate.slice(8, 10)) || 1,
      };

      const resetGoalInputs = () => {
        el.goalTitle.value = '';
        el.goalTarget.value = '';
        el.goalInitialPaid.value = '';
        el.goalTotalInst.value = '';
        el.goalDoneInst.value = '0';
        el.goalMonthlyAmount.value = '';
        if (el.goalAddPending) el.goalAddPending.checked = true;
        if (el.goalAddRecurring) el.goalAddRecurring.checked = false;
        updateGoalMonthlyPlaceholder();
      };

      if (ui.mode === 'cloud') {
        try {
          Core.addGoalOrDebt(ui.state, payload);
        } catch (err) {
          showFormError(el.goalFormError, err.message);
          return;
        }

        el.goalSubmitBtn.disabled = true;
        try {
          const data = await apiRequest('/api/goals', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          let nextState = {
            ...ui.state,
            goalsDebts: [...(ui.state.goalsDebts || []), data.goal],
          };
          if (data.recurringTemplate) {
            nextState = {
              ...nextState,
              recurringTemplates: [...(nextState.recurringTemplates || []), data.recurringTemplate],
            };
          }
          if (data.transaction) {
            nextState = Core.restoreTransaction(nextState, data.transaction);
          }
          ui.state = nextState;
          resetGoalInputs();
          renderGoalsModal();
          renderAll();
          showToast(
            data.transaction
              ? `"${data.goal.title}" creado y agendado como pendiente en este mes`
              : `"${data.goal.title}" guardado`
          );
        } catch (err) {
          showFormError(el.goalFormError, err.message);
        } finally {
          el.goalSubmitBtn.disabled = false;
        }
        return;
      }

      try {
        let res = Core.addGoalOrDebt(ui.state, payload);
        let nextState = res.state;
        let createdPending = false;

        if (payload.createPending && scheduledAmount > 0) {
          const categoryId = res.goal.kind === 'debt' ? 'deudas' : 'otros_gastos';
          const note = res.goal.kind === 'debt' ? `Cuota ${res.goal.title}` : `Meta ${res.goal.title}`;
          let templateId = null;

          if (alsoCreateRecurring) {
            const recRes = Core.addRecurringTemplate(nextState, {
              type: 'expense',
              amount: scheduledAmount,
              categoryId,
              note,
              dayOfMonth: payload.recurringDay,
              paymentMethod: payload.pendingPaymentMethod,
              goalId: res.goal.id,
            });
            nextState = recRes.state;
            templateId = recRes.template.id;
          }

          const txRes = Core.addTransaction(nextState, {
            type: 'expense',
            amount: scheduledAmount,
            categoryId,
            note,
            date: pendingDate,
            status: 'pending',
            paymentMethod: payload.pendingPaymentMethod,
            templateId,
            goalId: res.goal.id,
          });
          nextState = txRes.state;
          createdPending = true;
        }

        ui.state = nextState;
        persistLocalIfNeeded();
        resetGoalInputs();
        renderGoalsModal();
        renderAll();
        showToast(
          createdPending
            ? `"${res.goal.title}" creado y agendado como pendiente en este mes`
            : `"${res.goal.title}" guardado`
        );
      } catch (err) {
        showFormError(el.goalFormError, err.message);
      }
    });

    // Categories modal
    const openCategories = (preferredType) => {
      ui.newCatType = preferredType || ui.entryType;
      showFormError(el.catFormError, '');
      renderCategoriesModal();
      openModal('categoriesModal');
    };

    el.btnOpenCategories.addEventListener('click', () => openCategories());
    el.btnQuickNewCat.addEventListener('click', () => openCategories(ui.entryType));

    document.querySelectorAll('[data-cat-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.newCatType = btn.dataset.catType;
        showFormError(el.catFormError, '');
        renderCategoriesModal();
      });
    });

    el.newCategoryForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      showFormError(el.catFormError, '');

      const payload = {
        name: el.newCatName.value,
        type: ui.newCatType,
        color: ui.newCatColor,
      };

      if (ui.mode === 'cloud') {
        try {
          Core.addCategory(ui.state, payload);
          const data = await apiRequest('/api/categories', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          ui.state = {
            ...ui.state,
            categories: [...ui.state.categories, data.category],
          };
          if (ui.entryType === data.category.type) {
            ui.entryCategoryId = data.category.id;
          }
          el.newCatName.value = '';
          renderCategoriesModal();
          renderAll();
          showToast(`Categoría "${data.category.name}" creada`);
        } catch (err) {
          showFormError(el.catFormError, err.message);
        }
        return;
      }

      try {
        const res = Core.addCategory(ui.state, payload);
        ui.state = res.state;
        if (ui.entryType === res.category.type) {
          ui.entryCategoryId = res.category.id;
        }
        persistLocalIfNeeded();
        el.newCatName.value = '';
        renderCategoriesModal();
        renderAll();
        showToast(`Categoría "${res.category.name}" creada`);
      } catch (err) {
        showFormError(el.catFormError, err.message);
      }
    });

    // Backup & CSV modal
    el.btnOpenBackup.addEventListener('click', () => openModal('backupModal'));

    el.btnExportCSV.addEventListener('click', () => {
      const csv = Core.exportToCSV(ui.state.transactions, ui.state.categories);
      triggerDownload(`miplata-movimientos-${Core.getTodayISO()}.csv`, csv, 'text/csv;charset=utf-8');
      showToast('Archivo CSV descargado');
    });

    el.btnDownloadBackup.addEventListener('click', () => {
      const json = Core.serializeBackup(ui.state);
      triggerDownload(`miplata-respaldo-${Core.getTodayISO()}.json`, json, 'application/json');
      showToast('Copia de respaldo descargada');
    });

    el.inputRestoreBackup.addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        const restored = Core.parseBackup(text);

        if (ui.mode === 'cloud') {
          await apiRequest('/api/state', {
            method: 'POST',
            body: JSON.stringify({
              mode: 'replace',
              categories: restored.categories.filter((c) => !c.isDefault),
              transactions: restored.transactions,
              recurringTemplates: restored.recurringTemplates || [],
              budgets: restored.budgets || {},
              goalsDebts: restored.goalsDebts || [],
            }),
          });
          await refreshCloudState();
          closeModal('backupModal');
          renderAll();
          showToast(`Respaldo restaurado en tu cuenta (${restored.transactions.length} movimientos)`);
          return;
        }

        ui.state = restored;
        persistLocalIfNeeded();
        closeModal('backupModal');
        renderAll();
        showToast(`Respaldo restaurado (${restored.transactions.length} movimientos)`);
      } catch (err) {
        showToast(err.message);
      }
    });

    el.btnResetAll.addEventListener('click', async () => {
      const confirmed = window.confirm(
        '¿Seguro que quieres borrar todos tus movimientos y categorías personalizadas? Esta acción no se puede deshacer.'
      );
      if (!confirmed) return;

      if (ui.mode === 'cloud') {
        try {
          await apiRequest('/api/state', { method: 'DELETE' });
          await refreshCloudState();
          ui.filterCategoryId = 'all';
          ui.filterType = 'all';
          ui.filterStatus = 'all';
          ui.filterWallet = 'all';
          ui.filterSearch = '';
          el.filterSearch.value = '';
          closeModal('backupModal');
          renderAll();
          showToast('Todos los datos de tu cuenta fueron borrados');
        } catch (err) {
          showToast(err.message);
        }
        return;
      }

      ui.state = Core.createInitialState();
      ui.filterCategoryId = 'all';
      ui.filterType = 'all';
      ui.filterStatus = 'all';
      ui.filterWallet = 'all';
      ui.filterSearch = '';
      el.filterSearch.value = '';
      persistLocalIfNeeded();
      closeModal('backupModal');
      renderAll();
      showToast('Todos los datos fueron borrados');
    });

    // Close modals via button, backdrop, or Escape
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) {
          backdrop.hidden = true;
        }
      });
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((m) => {
          m.hidden = true;
        });
      }
    });

    // Toast Undo
    el.toastUndoBtn.addEventListener('click', () => {
      if (typeof ui.undoAction === 'function') {
        const fn = ui.undoAction;
        ui.undoAction = null;
        el.toast.hidden = true;
        fn();
      }
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const isSecure =
      window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!isSecure) return;

    window.addEventListener('load', () => {
      try {
        navigator.serviceWorker.register('./sw.js').catch(() => {
          // Ignore registration errors
        });
      } catch {
        // Ignore registration errors
      }
    });
  }

  async function initAuthAndApp() {
    showScreen('loading');

    let callbackResult = null;
    try {
      callbackResult = await handleAuthCallback();
    } catch (err) {
      showFormError(el.authError, translateAuthError(err));
    }

    if (callbackResult?.type === 'invite' && callbackResult.token) {
      ui.mode = 'cloud';
      ui.inviteToken = callbackResult.token;
      el.authTabs.hidden = true;
      el.authForm.hidden = true;
      el.oauthSection.hidden = true;
      el.inviteForm.hidden = false;
      showScreen('auth');
      return;
    }

    if (callbackResult?.type === 'recovery') {
      ui.mode = 'cloud';
      el.authTabs.hidden = true;
      el.authForm.hidden = true;
      el.oauthSection.hidden = true;
      el.recoveryForm.hidden = false;
      showScreen('auth');
      return;
    }

    try {
      const settings = await getSettings();
      ui.mode = 'cloud';
      renderAuthSettings(settings);

      const user = await getUser();
      if (user) {
        await enterCloudApp(user);
      } else {
        if (callbackResult?.type === 'confirmation') {
          el.authInfo.textContent = '¡Correo confirmado! Ya puedes iniciar sesión.';
          el.authInfo.hidden = false;
        }
        showScreen('auth');
      }
    } catch {
      // Netlify Identity not available (e.g. localhost:4173 or offline file://) -> Local mode
      ui.mode = 'local';
      ui.state = loadLocalState();
      showScreen('app');
      renderAll();
    }
  }

  applyTheme(document.documentElement.dataset.theme || 'light', false);
  wireEvents();
  registerServiceWorker();
  initAuthAndApp();
})();
