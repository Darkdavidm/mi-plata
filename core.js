(function (root) {
  'use strict';

  const STORAGE_KEY = 'miplata_state_v1';

  const SPANISH_MONTHS = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ];

  const SPANISH_MONTHS_SHORT = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];

  const DEFAULT_CATEGORIES = [
    { id: 'alimentacion', name: 'Alimentación', type: 'expense', color: '#F97316', icon: 'food', isDefault: true },
    { id: 'transporte', name: 'Transporte', type: 'expense', color: '#3B82F6', icon: 'bus', isDefault: true },
    { id: 'vivienda', name: 'Vivienda y Servicios', type: 'expense', color: '#8B5CF6', icon: 'home', isDefault: true },
    { id: 'salud', name: 'Salud', type: 'expense', color: '#10B981', icon: 'heart', isDefault: true },
    { id: 'ocio', name: 'Ocio y Salidas', type: 'expense', color: '#EC4899', icon: 'sparkle', isDefault: true },
    { id: 'educacion', name: 'Educación', type: 'expense', color: '#6366F1', icon: 'book', isDefault: true },
    { id: 'deudas', name: 'Deudas y Cuotas', type: 'expense', color: '#EF4444', icon: 'card', isDefault: true },
    { id: 'otros_gastos', name: 'Otros gastos', type: 'expense', color: '#64748B', icon: 'tag', isDefault: true },
    { id: 'salario', name: 'Salario / Nómina', type: 'income', color: '#059669', icon: 'briefcase', isDefault: true },
    { id: 'independiente', name: 'Trabajo independiente', type: 'income', color: '#0D9488', icon: 'laptop', isDefault: true },
    { id: 'extra', name: 'Negocio / Extra', type: 'income', color: '#0284C7', icon: 'coins', isDefault: true },
    { id: 'regalo', name: 'Reembolso / Regalo', type: 'income', color: '#84CC16', icon: 'gift', isDefault: true },
    { id: 'otros_ingresos', name: 'Otros ingresos', type: 'income', color: '#64748B', icon: 'tag', isDefault: true },
  ];

  /**
   * Formats an integer COP amount deterministically using '.' as thousands separator.
   * Examples: 50000 -> "$ 50.000", -50000 -> "-$ 50.000", showSign +50000 -> "+$ 50.000".
   */
  function formatCOP(amount, { showSign = false } = {}) {
    const num = Number(amount);
    const rounded = Number.isFinite(num) ? Math.round(num) : 0;
    const absVal = Math.abs(rounded);
    const formatted = String(absVal).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    if (rounded < 0) {
      return `-$ ${formatted}`;
    }
    if (showSign && rounded > 0) {
      return `+$ ${formatted}`;
    }
    return `$ ${formatted}`;
  }

  /**
   * Strips non-digits and formats live numeric input with '.' thousands separators.
   */
  function formatAmountInput(raw) {
    const digits = String(raw == null ? '' : raw).replace(/\D+/g, '');
    if (!digits) return '';
    const trimmed = digits.replace(/^0+(?=\d)/, '');
    if (trimmed === '0') return '';
    return trimmed.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /**
   * Parses raw or formatted COP input into a non-negative integer.
   */
  function parseCOPInput(raw) {
    const digits = String(raw == null ? '' : raw).replace(/\D+/g, '');
    if (!digits) return 0;
    const parsed = Number.parseInt(digits, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatLocalDateISO(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  /**
   * Returns local YYYY-MM-DD for today (or a supplied Date instance).
   */
  function getTodayISO(now = new Date()) {
    return formatLocalDateISO(now);
  }

  /**
   * Returns local YYYY-MM-DD for yesterday relative to `now`.
   */
  function getYesterdayISO(now = new Date()) {
    const copy = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return formatLocalDateISO(copy);
  }

  function isValidDateISO(dateISO) {
    if (typeof dateISO !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
      return false;
    }
    const [y, m, d] = dateISO.split('-').map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const probe = new Date(y, m - 1, d);
    return probe.getFullYear() === y && probe.getMonth() === m - 1 && probe.getDate() === d;
  }

  function parseDateParts(dateISO) {
    const [year, month, day] = dateISO.split('-').map(Number);
    return { year, month, day };
  }

  /**
   * Extracts YYYY-MM from YYYY-MM-DD.
   */
  function getMonthKey(dateISO) {
    if (typeof dateISO !== 'string' || dateISO.length < 7) return '';
    return dateISO.slice(0, 7);
  }

  /**
   * Shifts a YYYY-MM month key by `delta` months safely across year boundaries.
   */
  function shiftMonth(monthKey, delta) {
    if (typeof monthKey !== 'string' || !/^\d{4}-\d{2}$/.test(monthKey)) {
      throw new Error('Mes inválido');
    }
    const [y, m] = monthKey.split('-').map(Number);
    const totalMonths = y * 12 + (m - 1) + Number(delta || 0);
    const nextYear = Math.floor(totalMonths / 12);
    const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
    return `${nextYear}-${pad2(nextMonth)}`;
  }

  /**
   * Formats YYYY-MM as capitalized Spanish month and year, e.g. "Diciembre 2026".
   */
  function formatMonthLabel(monthKey) {
    if (!monthKey || monthKey === 'all') return 'Todos los meses';
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
    const [y, m] = monthKey.split('-').map(Number);
    const monthName = SPANISH_MONTHS[m - 1] || '';
    return `${monthName} ${y}`.trim();
  }

  /**
   * Formats a YYYY-MM-DD date header relative to local todayISO without timezone drift.
   */
  function formatDayHeader(dateISO, todayISO = getTodayISO()) {
    if (!isValidDateISO(dateISO)) return String(dateISO || '');
    if (dateISO === todayISO) return 'Hoy';

    const { year: ty, month: tm, day: td } = parseDateParts(todayISO);
    const yesterdayISO = formatLocalDateISO(new Date(ty, tm - 1, td - 1));
    if (dateISO === yesterdayISO) return 'Ayer';

    const { year, month, day } = parseDateParts(dateISO);
    const monthShort = SPANISH_MONTHS_SHORT[month - 1] || '';
    if (year === ty) {
      return `${day} de ${monthShort}`;
    }
    return `${day} de ${monthShort} de ${year}`;
  }

  function cloneCategories(categories = DEFAULT_CATEGORIES) {
    return categories.map((cat) => ({ ...cat }));
  }

  function normalizeStatus(raw) {
    return raw === 'pending' ? 'pending' : 'executed';
  }

  function createInitialState() {
    return {
      version: 1,
      categories: cloneCategories(DEFAULT_CATEGORIES),
      transactions: [],
      recurringTemplates: [],
    };
  }

  function generateId(prefix = 'tx') {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  function validateTransactionInput(state, input) {
    if (!input || typeof input !== 'object') {
      throw new Error('Datos del movimiento inválidos.');
    }
    const type = input.type;
    if (type !== 'income' && type !== 'expense') {
      throw new Error('El tipo debe ser ingreso o gasto.');
    }

    const amount = typeof input.amount === 'number' ? Math.round(input.amount) : parseCOPInput(input.amount);
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new Error('Ingresa un monto mayor a $ 0.');
    }

    const category = state.categories.find((c) => c.id === input.categoryId);
    if (!category || category.type !== type) {
      throw new Error('Selecciona una categoría válida para este movimiento.');
    }

    const date = input.date;
    if (!isValidDateISO(date)) {
      throw new Error('Ingresa una fecha válida.');
    }

    const note = typeof input.note === 'string' ? input.note.trim().slice(0, 140) : '';
    const status = normalizeStatus(input.status);
    const templateId =
      typeof input.templateId === 'string' && input.templateId.trim() ? input.templateId.trim() : null;

    const clean = { type, amount, categoryId: category.id, date, note, status };
    if (templateId) {
      clean.templateId = templateId;
    }
    return clean;
  }

  function addTransaction(state, input) {
    const clean = validateTransactionInput(state, input);
    const transaction = {
      id: generateId('tx'),
      ...clean,
      createdAt: new Date().toISOString(),
    };
    const nextState = {
      ...state,
      transactions: [transaction, ...state.transactions],
    };
    return { state: nextState, transaction };
  }

  function updateTransaction(state, id, patch) {
    const idx = state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) {
      throw new Error('No se encontró el movimiento a editar.');
    }
    const existing = state.transactions[idx];
    const merged = {
      type: patch.type !== undefined ? patch.type : existing.type,
      amount: patch.amount !== undefined ? patch.amount : existing.amount,
      categoryId: patch.categoryId !== undefined ? patch.categoryId : existing.categoryId,
      date: patch.date !== undefined ? patch.date : existing.date,
      note: patch.note !== undefined ? patch.note : existing.note,
      status: patch.status !== undefined ? patch.status : existing.status,
      templateId: patch.templateId !== undefined ? patch.templateId : existing.templateId,
    };
    const clean = validateTransactionInput(state, merged);
    const updated = {
      ...existing,
      ...clean,
      updatedAt: new Date().toISOString(),
    };
    const nextTransactions = state.transactions.slice();
    nextTransactions[idx] = updated;
    return {
      state: { ...state, transactions: nextTransactions },
      transaction: updated,
    };
  }

  function deleteTransaction(state, id) {
    const idx = state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) {
      return { state, removed: null };
    }
    const removed = state.transactions[idx];
    const nextTransactions = state.transactions.filter((t) => t.id !== id);
    return {
      state: { ...state, transactions: nextTransactions },
      removed,
    };
  }

  function restoreTransaction(state, transaction) {
    if (!transaction || typeof transaction !== 'object' || !transaction.id) {
      throw new Error('Movimiento inválido para restaurar.');
    }
    if (state.transactions.some((t) => t.id === transaction.id)) {
      return state;
    }
    const nextItem = {
      ...transaction,
      status: normalizeStatus(transaction.status),
    };
    return {
      ...state,
      transactions: [nextItem, ...state.transactions],
    };
  }

  function addRecurringTemplate(state, input) {
    if (!input || typeof input !== 'object') {
      throw new Error('Datos del movimiento fijo inválidos.');
    }
    const type = input.type;
    if (type !== 'income' && type !== 'expense') {
      throw new Error('El tipo debe ser ingreso o gasto.');
    }
    const amount = typeof input.amount === 'number' ? Math.round(input.amount) : parseCOPInput(input.amount);
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new Error('Ingresa un monto mayor a $ 0.');
    }
    const category = state.categories.find((c) => c.id === input.categoryId);
    if (!category || category.type !== type) {
      throw new Error('Selecciona una categoría válida.');
    }
    const note = typeof input.note === 'string' ? input.note.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
    if (!note) {
      throw new Error('Escribe un nombre o descripción para este fijo.');
    }
    const rawDay = Number(input.dayOfMonth);
    const dayOfMonth = Number.isInteger(rawDay) ? rawDay : Math.round(rawDay);
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
      throw new Error('El día del mes debe estar entre 1 y 31.');
    }

    const template = {
      id: generateId('rec'),
      type,
      amount,
      categoryId: category.id,
      note,
      dayOfMonth,
      createdAt: new Date().toISOString(),
    };

    const existingList = Array.isArray(state.recurringTemplates) ? state.recurringTemplates : [];
    return {
      state: {
        ...state,
        recurringTemplates: [...existingList, template],
      },
      template,
    };
  }

  function deleteRecurringTemplate(state, templateId) {
    const existingList = Array.isArray(state.recurringTemplates) ? state.recurringTemplates : [];
    return {
      ...state,
      recurringTemplates: existingList.filter((t) => t.id !== templateId),
    };
  }

  function generateRecurringForMonth(state, monthKey) {
    if (typeof monthKey !== 'string' || !/^\d{4}-\d{2}$/.test(monthKey)) {
      throw new Error('Mes inválido.');
    }
    const [year, month] = monthKey.split('-').map(Number);
    const templates = Array.isArray(state.recurringTemplates) ? state.recurringTemplates : [];

    const existingTemplateIds = new Set(
      state.transactions
        .filter((tx) => getMonthKey(tx.date) === monthKey && tx.templateId)
        .map((tx) => tx.templateId)
    );

    const created = [];
    let skippedCount = 0;
    const baseMs = Date.now();

    for (let i = 0; i < templates.length; i += 1) {
      const tpl = templates[i];
      if (existingTemplateIds.has(tpl.id)) {
        skippedCount += 1;
        continue;
      }
      const tx = {
        id: generateId('tx'),
        type: tpl.type,
        amount: tpl.amount,
        categoryId: tpl.categoryId,
        note: tpl.note,
        date: clampDayInMonth(year, month, tpl.dayOfMonth),
        status: 'pending',
        templateId: tpl.id,
        createdAt: new Date(baseMs + i).toISOString(),
      };
      created.push(tx);
    }

    return {
      state: {
        ...state,
        transactions: [...created, ...state.transactions],
      },
      created,
      skippedCount,
    };
  }

  function addCategory(state, { name, type, color = '#0F766E' }) {
    if (type !== 'income' && type !== 'expense') {
      throw new Error('El tipo de categoría debe ser ingreso o gasto.');
    }
    const cleanName = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ').slice(0, 36) : '';
    if (!cleanName) {
      throw new Error('Escribe un nombre para la categoría.');
    }
    const duplicate = state.categories.some(
      (c) => c.type === type && c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`Ya existe una categoría llamada "${cleanName}".`);
    }

    const safeColor = /^#[0-9A-Fa-f]{6}$/.test(String(color || '')) ? color : '#0F766E';
    const category = {
      id: generateId('cat'),
      name: cleanName,
      type,
      color: safeColor,
      icon: 'tag',
      isDefault: false,
    };
    return {
      state: {
        ...state,
        categories: [...state.categories, category],
      },
      category,
    };
  }

  function deleteCategory(state, categoryId) {
    const category = state.categories.find((c) => c.id === categoryId);
    if (!category) {
      throw new Error('No se encontró la categoría.');
    }
    if (category.isDefault) {
      throw new Error('Las categorías base no se pueden eliminar.');
    }
    const inUse = state.transactions.some((t) => t.categoryId === categoryId);
    if (inUse) {
      throw new Error('No puedes eliminar una categoría que ya tiene movimientos registrados.');
    }
    return {
      ...state,
      categories: state.categories.filter((c) => c.id !== categoryId),
    };
  }

  function compareTransactionsDesc(a, b) {
    if (a.date !== b.date) {
      return a.date > b.date ? -1 : 1;
    }
    const ca = a.createdAt || '';
    const cb = b.createdAt || '';
    if (ca !== cb) {
      return ca > cb ? -1 : 1;
    }
    return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
  }

  function filterTransactions(
    transactions,
    { monthKey = 'all', type = 'all', categoryId = 'all', status = 'all', search = '', categories = [] } = {}
  ) {
    const query = typeof search === 'string' ? search.trim().toLowerCase() : '';
    const categoryMap = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));

    return transactions
      .filter((tx) => {
        if (monthKey && monthKey !== 'all' && getMonthKey(tx.date) !== monthKey) {
          return false;
        }
        if (type && type !== 'all' && tx.type !== type) {
          return false;
        }
        if (categoryId && categoryId !== 'all' && tx.categoryId !== categoryId) {
          return false;
        }
        if (status && status !== 'all' && normalizeStatus(tx.status) !== status) {
          return false;
        }
        if (query) {
          const noteMatch = (tx.note || '').toLowerCase().includes(query);
          const catName = categoryMap.get(tx.categoryId) || '';
          const catMatch = catName.includes(query);
          const amountMatch = String(tx.amount).includes(query.replace(/\D+/g, '') || '__no_digits__');
          if (!noteMatch && !catMatch && !amountMatch) {
            return false;
          }
        }
        return true;
      })
      .slice()
      .sort(compareTransactionsDesc);
  }

  function computeSummary(transactions) {
    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    let pendingIncome = 0;
    let pendingExpense = 0;
    let pendingIncomeCount = 0;
    let pendingExpenseCount = 0;

    for (const tx of transactions) {
      const status = normalizeStatus(tx.status);
      if (status === 'pending') {
        if (tx.type === 'income') {
          pendingIncome += tx.amount;
          pendingIncomeCount += 1;
        } else if (tx.type === 'expense') {
          pendingExpense += tx.amount;
          pendingExpenseCount += 1;
        }
      } else {
        if (tx.type === 'income') {
          totalIncome += tx.amount;
          incomeCount += 1;
        } else if (tx.type === 'expense') {
          totalExpense += tx.amount;
          expenseCount += 1;
        }
      }
    }

    const balance = totalIncome - totalExpense;
    const projectedIncome = totalIncome + pendingIncome;
    const projectedExpense = totalExpense + pendingExpense;
    const projectedBalance = projectedIncome - projectedExpense;
    const spentRatio =
      totalIncome > 0
        ? Math.round((totalExpense / totalIncome) * 100)
        : totalExpense > 0
          ? 100
          : 0;
    const savedRatio = totalIncome > 0 ? Math.max(0, 100 - spentRatio) : 0;

    return {
      totalIncome,
      totalExpense,
      balance,
      incomeCount,
      expenseCount,
      pendingIncome,
      pendingExpense,
      pendingIncomeCount,
      pendingExpenseCount,
      projectedIncome,
      projectedExpense,
      projectedBalance,
      spentRatio,
      savedRatio,
    };
  }

  function computeCategoryBreakdown(transactions, categories, type = 'expense') {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const totals = new Map();
    let grandTotal = 0;

    for (const tx of transactions) {
      if (tx.type !== type) continue;
      grandTotal += tx.amount;
      const entry = totals.get(tx.categoryId) || { amount: 0, count: 0 };
      entry.amount += tx.amount;
      entry.count += 1;
      totals.set(tx.categoryId, entry);
    }

    const result = [];
    for (const [categoryId, entry] of totals.entries()) {
      const cat = catMap.get(categoryId) || {
        id: categoryId,
        name: 'Sin categoría',
        type,
        color: '#64748B',
        icon: 'tag',
      };
      const percentage = grandTotal > 0 ? Math.round((entry.amount / grandTotal) * 100) : 0;
      result.push({
        categoryId,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        amount: entry.amount,
        count: entry.count,
        percentage,
      });
    }

    result.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'es'));
    return result;
  }

  function groupTransactionsByDate(transactions) {
    const groups = [];
    const byDate = new Map();

    for (const tx of transactions) {
      let group = byDate.get(tx.date);
      if (!group) {
        group = { date: tx.date, items: [] };
        byDate.set(tx.date, group);
        groups.push(group);
      }
      group.items.push(tx);
    }
    return groups;
  }

  function csvEscape(value) {
    const str = String(value == null ? '' : value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportToCSV(transactions, categories) {
    const catMap = new Map(categories.map((c) => [c.id, c.name]));
    const header = ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto (COP)', 'Estado'].map(csvEscape).join(',');
    const sorted = transactions.slice().sort(compareTransactionsDesc);
    const rows = sorted.map((tx) => {
      const tipo = tx.type === 'income' ? 'Ingreso' : 'Gasto';
      const catName = catMap.get(tx.categoryId) || 'Sin categoría';
      const estado = normalizeStatus(tx.status) === 'pending' ? 'Pendiente' : 'Ejecutado';
      return [tx.date, tipo, catName, tx.note || '', tx.amount, estado].map(csvEscape).join(',');
    });
    return '\uFEFF' + [header, ...rows].join('\r\n');
  }

  function serializeBackup(state) {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        categories: state.categories,
        transactions: state.transactions,
        recurringTemplates: Array.isArray(state.recurringTemplates) ? state.recurringTemplates : [],
      },
      null,
      2
    );
  }

  function mergeWithDefaultCategories(rawCategories) {
    const defaults = cloneCategories(DEFAULT_CATEGORIES);
    const byId = new Map(defaults.map((c) => [c.id, c]));

    for (const item of rawCategories) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.id !== 'string' || !item.id.trim()) continue;
      if (typeof item.name !== 'string' || !item.name.trim()) continue;
      if (item.type !== 'income' && item.type !== 'expense') continue;
      if (!byId.has(item.id)) {
        byId.set(item.id, {
          id: item.id,
          name: item.name.trim().slice(0, 36),
          type: item.type,
          color: /^#[0-9A-Fa-f]{6}$/.test(String(item.color || '')) ? item.color : '#0F766E',
          icon: typeof item.icon === 'string' && item.icon ? item.icon : 'tag',
          isDefault: Boolean(item.isDefault),
        });
      }
    }
    return Array.from(byId.values());
  }

  function parseBackup(jsonText) {
    let parsed;
    try {
      parsed = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
    } catch {
      throw new Error('El archivo no tiene un formato JSON válido.');
    }

    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
      throw new Error('El respaldo no tiene la estructura esperada de MiPlata.');
    }

    const categories = mergeWithDefaultCategories(parsed.categories);
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const cleanTransactions = [];

    for (const tx of parsed.transactions) {
      if (!tx || typeof tx !== 'object') {
        throw new Error('El respaldo contiene un movimiento inválido.');
      }
      if (tx.type !== 'income' && tx.type !== 'expense') {
        throw new Error('El respaldo contiene un tipo de movimiento inválido.');
      }
      const amount = Number(tx.amount);
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error('El respaldo contiene un monto inválido.');
      }
      if (!isValidDateISO(tx.date)) {
        throw new Error('El respaldo contiene una fecha inválida.');
      }
      const fallbackCatId = tx.type === 'income' ? 'otros_ingresos' : 'otros_gastos';
      const cat = catMap.get(tx.categoryId);
      const validCategoryId = cat && cat.type === tx.type ? cat.id : fallbackCatId;

      const cleanTx = {
        id: typeof tx.id === 'string' && tx.id ? tx.id : generateId('tx'),
        type: tx.type,
        amount,
        categoryId: validCategoryId,
        date: tx.date,
        note: typeof tx.note === 'string' ? tx.note.trim().slice(0, 140) : '',
        status: normalizeStatus(tx.status),
        createdAt: typeof tx.createdAt === 'string' ? tx.createdAt : new Date().toISOString(),
      };
      if (typeof tx.templateId === 'string' && tx.templateId.trim()) {
        cleanTx.templateId = tx.templateId.trim();
      }
      cleanTransactions.push(cleanTx);
    }

    const cleanRecurring = [];
    if (Array.isArray(parsed.recurringTemplates)) {
      for (const tpl of parsed.recurringTemplates) {
        if (!tpl || typeof tpl !== 'object') continue;
        if (tpl.type !== 'income' && tpl.type !== 'expense') continue;
        const amount = Number(tpl.amount);
        if (!Number.isInteger(amount) || amount <= 0) continue;
        const note = typeof tpl.note === 'string' ? tpl.note.trim().slice(0, 100) : '';
        if (!note) continue;
        const rawDay = Number(tpl.dayOfMonth);
        const dayOfMonth = Number.isInteger(rawDay) && rawDay >= 1 && rawDay <= 31 ? rawDay : 1;
        const fallbackCatId = tpl.type === 'income' ? 'otros_ingresos' : 'otros_gastos';
        const cat = catMap.get(tpl.categoryId);
        const validCategoryId = cat && cat.type === tpl.type ? cat.id : fallbackCatId;

        cleanRecurring.push({
          id: typeof tpl.id === 'string' && tpl.id ? tpl.id : generateId('rec'),
          type: tpl.type,
          amount,
          categoryId: validCategoryId,
          note,
          dayOfMonth,
          createdAt: typeof tpl.createdAt === 'string' ? tpl.createdAt : new Date().toISOString(),
        });
      }
    }

    return {
      version: 1,
      categories,
      transactions: cleanTransactions.sort(compareTransactionsDesc),
      recurringTemplates: cleanRecurring,
    };
  }

  function clampDayInMonth(year, month, day) {
    const maxDay = new Date(year, month, 0).getDate();
    const safeDay = Math.max(1, Math.min(day, maxDay));
    return `${year}-${pad2(month)}-${pad2(safeDay)}`;
  }

  function createDemoTransactions(todayISO = getTodayISO()) {
    const safeToday = isValidDateISO(todayISO) ? todayISO : getTodayISO();
    const { year, month, day } = parseDateParts(safeToday);

    const dayFor = (offsetBack, fallbackDay) => {
      const target = day >= offsetBack + 1 ? day - offsetBack : Math.min(day, fallbackDay);
      return clampDayInMonth(year, month, target);
    };

    const samples = [
      { type: 'income', amount: 1450000, categoryId: 'salario', date: dayFor(6, 1), note: 'Quincena', status: 'executed' },
      { type: 'expense', amount: 480000, categoryId: 'vivienda', date: dayFor(5, 1), note: 'Arriendo y servicios', status: 'pending' },
      { type: 'expense', amount: 165000, categoryId: 'alimentacion', date: dayFor(4, 2), note: 'Mercado semanal en D1', status: 'executed' },
      { type: 'expense', amount: 32000, categoryId: 'transporte', date: dayFor(3, 2), note: 'Recarga tarjeta TransMilenio', status: 'pending' },
      { type: 'income', amount: 220000, categoryId: 'independiente', date: dayFor(2, 3), note: 'Trabajo freelance fin de semana', status: 'executed' },
      { type: 'expense', amount: 54000, categoryId: 'ocio', date: dayFor(1, 3), note: 'Cine y helado', status: 'executed' },
      { type: 'expense', amount: 18500, categoryId: 'alimentacion', date: safeToday, note: 'Almuerzo corrientazo', status: 'executed' },
      { type: 'expense', amount: 9500, categoryId: 'ocio', date: safeToday, note: 'Café de la tarde', status: 'executed' },
    ];

    const baseTime = Date.now();
    return samples.map((item, idx) => ({
      id: `demo_${idx + 1}_${baseTime.toString(36)}`,
      ...item,
      createdAt: new Date(baseTime + idx * 1000).toISOString(),
    }));
  }

  const api = {
    STORAGE_KEY,
    DEFAULT_CATEGORIES,
    normalizeStatus,
    formatCOP,
    formatAmountInput,
    parseCOPInput,
    getTodayISO,
    getYesterdayISO,
    isValidDateISO,
    getMonthKey,
    shiftMonth,
    formatMonthLabel,
    formatDayHeader,
    createInitialState,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    restoreTransaction,
    addCategory,
    deleteCategory,
    addRecurringTemplate,
    deleteRecurringTemplate,
    generateRecurringForMonth,
    filterTransactions,
    computeSummary,
    computeCategoryBreakdown,
    groupTransactionsByDate,
    exportToCSV,
    serializeBackup,
    parseBackup,
    createDemoTransactions,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MiPlataCore = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
