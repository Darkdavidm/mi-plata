'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../core.js');

test('COP formatting and input parsing', () => {
  assert.equal(Core.formatCOP(0), '$ 0');
  assert.equal(Core.formatCOP(50000), '$ 50.000');
  assert.equal(Core.formatCOP(-1250000), '-$ 1.250.000');
  assert.equal(Core.formatCOP(2500000, { showSign: true }), '+$ 2.500.000');
  assert.equal(Core.formatCOP(-50000, { showSign: true }), '-$ 50.000');
  assert.equal(Core.formatCOP(0, { showSign: true }), '$ 0');

  assert.equal(Core.formatAmountInput('00050000'), '50.000');
  assert.equal(Core.formatAmountInput('abc1234567xyz'), '1.234.567');
  assert.equal(Core.formatAmountInput(''), '');
  assert.equal(Core.formatAmountInput('0'), '');

  assert.equal(Core.parseCOPInput('1.250.000'), 1250000);
  assert.equal(Core.parseCOPInput('$ 50.000'), 50000);
  assert.equal(Core.parseCOPInput(''), 0);
  assert.equal(Core.parseCOPInput('abc'), 0);
});

test('Local-safe date helpers and month shifting', () => {
  assert.equal(Core.getMonthKey('2026-12-02'), '2026-12');
  assert.equal(Core.shiftMonth('2026-12', 1), '2027-01');
  assert.equal(Core.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(Core.formatMonthLabel('2026-12'), 'Diciembre 2026');
  assert.equal(Core.formatMonthLabel('all'), 'Todos los meses');

  assert.equal(Core.formatDayHeader('2026-12-02', '2026-12-02'), 'Hoy');
  assert.equal(Core.formatDayHeader('2026-12-01', '2026-12-02'), 'Ayer');
  assert.equal(Core.formatDayHeader('2026-11-28', '2026-12-02'), '28 de nov');
  assert.equal(Core.formatDayHeader('2025-12-24', '2026-12-02'), '24 de dic de 2025');
});

test('Transaction CRUD and validation', () => {
  let state = Core.createInitialState();

  assert.throws(
    () =>
      Core.addTransaction(state, {
        type: 'expense',
        amount: 0,
        categoryId: 'alimentacion',
        date: '2026-12-02',
      }),
    /monto mayor/
  );

  assert.throws(
    () =>
      Core.addTransaction(state, {
        type: 'expense',
        amount: 20000,
        categoryId: 'salario',
        date: '2026-12-02',
      }),
    /categoría válida/
  );

  const added = Core.addTransaction(state, {
    type: 'expense',
    amount: 25000,
    categoryId: 'alimentacion',
    note: '  Almuerzo  ',
    date: '2026-12-02',
  });
  state = added.state;
  assert.equal(state.transactions.length, 1);
  assert.equal(added.transaction.note, 'Almuerzo');

  const updated = Core.updateTransaction(state, added.transaction.id, {
    amount: 30000,
    note: 'Almuerzo y jugo',
  });
  state = updated.state;
  assert.equal(state.transactions[0].amount, 30000);
  assert.equal(state.transactions[0].note, 'Almuerzo y jugo');

  const deleted = Core.deleteTransaction(state, added.transaction.id);
  state = deleted.state;
  assert.equal(state.transactions.length, 0);
  assert.equal(deleted.removed.id, added.transaction.id);

  state = Core.restoreTransaction(state, deleted.removed);
  assert.equal(state.transactions.length, 1);
  assert.equal(state.transactions[0].id, added.transaction.id);
});

test('Filtering, summary, and category breakdown', () => {
  let state = Core.createInitialState();
  state = Core.addTransaction(state, {
    type: 'income',
    amount: 2000000,
    categoryId: 'salario',
    note: 'Quincena',
    date: '2026-12-01',
  }).state;
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 500000,
    categoryId: 'vivienda',
    note: 'Arriendo',
    date: '2026-12-02',
  }).state;
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 100000,
    categoryId: 'alimentacion',
    note: 'Mercado',
    date: '2026-12-02',
  }).state;
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 50000,
    categoryId: 'transporte',
    note: 'Mes pasado',
    date: '2026-11-20',
  }).state;

  const decTxs = Core.filterTransactions(state.transactions, {
    monthKey: '2026-12',
    categories: state.categories,
  });
  assert.equal(decTxs.length, 3);

  const searchRes = Core.filterTransactions(state.transactions, {
    monthKey: '2026-12',
    search: 'mercado',
    categories: state.categories,
  });
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].categoryId, 'alimentacion');

  const summary = Core.computeSummary(decTxs);
  assert.equal(summary.totalIncome, 2000000);
  assert.equal(summary.totalExpense, 600000);
  assert.equal(summary.balance, 1400000);
  assert.equal(summary.spentRatio, 30);
  assert.equal(summary.savedRatio, 70);

  const zeroIncomeSummary = Core.computeSummary([
    { type: 'expense', amount: 45000 },
  ]);
  assert.equal(zeroIncomeSummary.balance, -45000);
  assert.equal(zeroIncomeSummary.spentRatio, 100);

  const breakdown = Core.computeCategoryBreakdown(decTxs, state.categories, 'expense');
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].categoryId, 'vivienda');
  assert.equal(breakdown[0].percentage, 83);
  assert.equal(breakdown[1].categoryId, 'alimentacion');
  assert.equal(breakdown[1].percentage, 17);
});

test('Custom category creation and deletion rules', () => {
  let state = Core.createInitialState();

  const added = Core.addCategory(state, {
    name: 'Mascotas',
    type: 'expense',
    color: '#F97316',
  });
  state = added.state;
  assert.ok(state.categories.some((c) => c.name === 'Mascotas'));

  assert.throws(
    () => Core.addCategory(state, { name: 'mascotas', type: 'expense', color: '#F97316' }),
    /Ya existe/
  );

  assert.throws(() => Core.deleteCategory(state, 'alimentacion'), /categorías base/);

  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 40000,
    categoryId: added.category.id,
    note: 'Comida perro',
    date: '2026-12-02',
  }).state;

  assert.throws(() => Core.deleteCategory(state, added.category.id), /movimientos registrados/);

  state = Core.deleteTransaction(state, state.transactions[0].id).state;
  state = Core.deleteCategory(state, added.category.id);
  assert.equal(state.categories.some((c) => c.id === added.category.id), false);
});

test('CSV export, JSON backup roundtrip, and demo data', () => {
  let state = Core.createInitialState();
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 35000,
    categoryId: 'alimentacion',
    note: 'Café, pan y "queso"',
    date: '2026-12-02',
  }).state;

  const csv = Core.exportToCSV(state.transactions, state.categories);
  assert.ok(csv.startsWith('\uFEFFFecha,Tipo,Categoría,Descripción,Monto (COP)'));
  assert.ok(csv.includes('"Café, pan y ""queso"""'));

  const backupJson = Core.serializeBackup(state);
  const parsed = Core.parseBackup(backupJson);
  assert.equal(parsed.transactions.length, 1);
  assert.equal(parsed.transactions[0].note, 'Café, pan y "queso"');

  assert.throws(() => Core.parseBackup('{bad json'), /JSON válido/);
  assert.throws(() => Core.parseBackup('{}'), /estructura esperada/);

  const demos = Core.createDemoTransactions('2026-12-02');
  assert.equal(demos.length, 8);
  assert.ok(demos.every((tx) => Core.isValidDateISO(tx.date) && tx.amount > 0));
  assert.ok(demos.some((tx) => tx.status === 'pending'));
  assert.ok(demos.some((tx) => tx.status === 'executed'));
});

test('Pending vs executed transactions, filtering, and projected summary', () => {
  let state = Core.createInitialState();

  state = Core.addTransaction(state, {
    type: 'income',
    amount: 2000000,
    categoryId: 'salario',
    note: 'Quincena',
    date: '2026-12-01',
    status: 'executed',
  }).state;

  const debt = Core.addTransaction(state, {
    type: 'expense',
    amount: 700000,
    categoryId: 'vivienda',
    note: 'Arriendo',
    date: '2026-12-05',
    status: 'pending',
  });
  state = debt.state;

  state = Core.addTransaction(state, {
    type: 'income',
    amount: 300000,
    categoryId: 'extra',
    note: 'Pago cliente',
    date: '2026-12-06',
    status: 'pending',
  }).state;

  const summary = Core.computeSummary(state.transactions);
  assert.equal(summary.totalIncome, 2000000);
  assert.equal(summary.totalExpense, 0);
  assert.equal(summary.balance, 2000000);
  assert.equal(summary.pendingExpense, 700000);
  assert.equal(summary.pendingIncome, 300000);
  assert.equal(summary.projectedBalance, 1600000);

  const pendingOnly = Core.filterTransactions(state.transactions, { status: 'pending' });
  assert.equal(pendingOnly.length, 2);

  const executedOnly = Core.filterTransactions(state.transactions, { status: 'executed' });
  assert.equal(executedOnly.length, 1);

  state = Core.updateTransaction(state, debt.transaction.id, { status: 'executed' }).state;
  const afterSummary = Core.computeSummary(state.transactions);
  assert.equal(afterSummary.balance, 1300000);
  assert.equal(afterSummary.pendingExpense, 0);
  assert.equal(afterSummary.projectedBalance, 1600000);
});

test('Recurring templates, day clamping, idempotent generation, and backup compatibility', () => {
  let state = Core.createInitialState();

  const rec1 = Core.addRecurringTemplate(state, {
    type: 'expense',
    amount: 450000,
    categoryId: 'vivienda',
    note: 'Arriendo',
    dayOfMonth: 31,
  });
  state = rec1.state;

  const rec2 = Core.addRecurringTemplate(state, {
    type: 'income',
    amount: 1500000,
    categoryId: 'salario',
    note: 'Nómina',
    dayOfMonth: 15,
  });
  state = rec2.state;

  const febGen = Core.generateRecurringForMonth(state, '2026-02');
  state = febGen.state;
  assert.equal(febGen.created.length, 2);
  assert.equal(febGen.skippedCount, 0);
  const arriendoTx = febGen.created.find((t) => t.templateId === rec1.template.id);
  assert.equal(arriendoTx.date, '2026-02-28');
  assert.equal(arriendoTx.status, 'pending');

  const secondGen = Core.generateRecurringForMonth(state, '2026-02');
  assert.equal(secondGen.created.length, 0);
  assert.equal(secondGen.skippedCount, 2);

  const csv = Core.exportToCSV(state.transactions, state.categories);
  assert.ok(csv.includes('Fecha,Tipo,Categoría,Descripción,Monto (COP),Estado'));
  assert.ok(csv.includes(',Pendiente'));

  const legacyBackup = JSON.stringify({
    version: 1,
    categories: state.categories,
    transactions: [
      {
        id: 'old_1',
        type: 'expense',
        amount: 12000,
        categoryId: 'alimentacion',
        date: '2026-12-01',
        note: 'Café',
      },
    ],
  });
  const parsedLegacy = Core.parseBackup(legacyBackup);
  assert.equal(parsedLegacy.transactions[0].status, 'executed');
  assert.deepEqual(parsedLegacy.recurringTemplates, []);

  const roundtrip = Core.parseBackup(Core.serializeBackup(state));
  assert.equal(roundtrip.recurringTemplates.length, 2);

  state = Core.deleteRecurringTemplate(state, rec2.template.id);
  assert.equal(state.recurringTemplates.length, 1);
});

test('Due date semaphore, category budgets, and wallet summary', () => {
  assert.equal(Core.getDueInfo('2026-11-30', '2026-12-02').level, 'overdue');
  assert.equal(Core.getDueInfo('2026-11-30', '2026-12-02').label, 'Venció hace 2 días');
  assert.equal(Core.getDueInfo('2026-12-02', '2026-12-02').level, 'today');
  assert.equal(Core.getDueInfo('2026-12-03', '2026-12-02').label, 'Vence mañana');
  assert.equal(Core.getDueInfo('2026-12-05', '2026-12-02').level, 'soon');
  assert.equal(Core.getDueInfo('2026-12-20', '2026-12-02').level, 'upcoming');

  let state = Core.createInitialState();
  state = Core.setCategoryBudget(state, 'ocio', 100000);
  state = Core.setCategoryBudget(state, 'alimentacion', 200000);
  state = Core.setCategoryBudget(state, 'transporte', 100000);

  state = Core.addTransaction(state, {
    type: 'income',
    amount: 1000000,
    categoryId: 'salario',
    date: '2026-12-01',
    paymentMethod: 'nequi',
  }).state;
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 120000,
    categoryId: 'ocio',
    date: '2026-12-02',
    paymentMethod: 'credito',
  }).state;
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 170000,
    categoryId: 'alimentacion',
    date: '2026-12-02',
    paymentMethod: 'nequi',
  }).state;
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 50000,
    categoryId: 'transporte',
    date: '2026-12-02',
    paymentMethod: 'efectivo',
  }).state;

  const breakdown = Core.computeCategoryBreakdown(
    state.transactions,
    state.categories,
    'expense',
    state.budgets
  );
  const ocio = breakdown.find((b) => b.categoryId === 'ocio');
  const alim = breakdown.find((b) => b.categoryId === 'alimentacion');
  const transp = breakdown.find((b) => b.categoryId === 'transporte');
  assert.equal(ocio.budgetStatus, 'over');
  assert.equal(alim.budgetStatus, 'warn');
  assert.equal(transp.budgetStatus, 'ok');

  const wallets = Core.computeWalletSummary(state.transactions);
  const nequi = wallets.find((w) => w.id === 'nequi');
  const credito = wallets.find((w) => w.id === 'credito');
  assert.equal(nequi.balance, 830000);
  assert.equal(credito.expense, 120000);

  const onlyNequi = Core.filterTransactions(state.transactions, { paymentMethod: 'nequi' });
  assert.equal(onlyNequi.length, 2);

  state = Core.setCategoryBudget(state, 'ocio', 0);
  assert.equal(state.budgets.ocio, undefined);
});

test('6-month evolution, month comparison, goals/debts, and backup roundtrip', () => {
  let state = Core.createInitialState();

  const debt = Core.addGoalOrDebt(state, {
    kind: 'debt',
    title: 'Crédito moto',
    targetAmount: 1000000,
    initialPaid: 200000,
    totalInstallments: 10,
    completedInstallments: 2,
  });
  state = debt.state;

  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 300000,
    categoryId: 'deudas',
    date: '2026-11-15',
    status: 'executed',
    paymentMethod: 'banco',
    goalId: debt.goal.id,
  }).state;

  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 100000,
    categoryId: 'deudas',
    date: '2026-12-15',
    status: 'pending',
    paymentMethod: 'banco',
    goalId: debt.goal.id,
  }).state;

  // Pending transaction must NOT advance progress yet
  let progress = Core.computeGoalsProgress(state.goalsDebts, state.transactions);
  assert.equal(progress[0].paidAmount, 500000);
  assert.equal(progress[0].paidInstallments, 3);
  assert.equal(progress[0].percentage, 50);

  // Marking it executed advances both amount and installments
  const pendingTx = state.transactions.find((t) => t.status === 'pending');
  state = Core.updateTransaction(state, pendingTx.id, { status: 'executed' }).state;
  progress = Core.computeGoalsProgress(state.goalsDebts, state.transactions);
  assert.equal(progress[0].paidAmount, 600000);
  assert.equal(progress[0].paidInstallments, 4);

  const evo = Core.computeMonthlyEvolution(state.transactions, '2026-12', 6);
  assert.equal(evo.length, 6);
  assert.equal(evo[0].monthKey, '2026-07');
  assert.equal(evo[5].monthKey, '2026-12');
  assert.equal(evo[4].expense, 300000);
  assert.equal(evo[5].expense, 100000);

  const cmp = Core.computeMonthComparison(state.transactions, '2026-12');
  assert.ok(cmp.diffPercent < 0);
  assert.ok(cmp.message.includes('menos'));

  const csv = Core.exportToCSV(state.transactions, state.categories);
  assert.ok(csv.includes('Fecha,Tipo,Categoría,Descripción,Monto (COP),Estado,Medio de pago'));

  const parsed = Core.parseBackup(Core.serializeBackup(state));
  assert.equal(parsed.goalsDebts.length, 1);
  assert.equal(parsed.transactions[0].paymentMethod, 'banco');

  state = Core.deleteGoalOrDebt(state, debt.goal.id);
  assert.equal(state.goalsDebts.length, 0);
  assert.equal(state.transactions.every((t) => !t.goalId), true);
});

test('Carryover pending from previous months and scheduled goal amount', () => {
  assert.equal(Core.formatShortMonth('2026-11-15'), 'nov');
  assert.equal(
    Core.computeGoalScheduledAmount({
      targetAmount: 1200000,
      initialPaid: 200000,
      totalInstallments: 12,
      completedInstallments: 2,
    }),
    100000
  );
  assert.equal(
    Core.computeGoalScheduledAmount({
      targetAmount: 1200000,
      initialPaid: 200000,
      totalInstallments: 12,
      completedInstallments: 2,
      monthlyAmount: 150000,
    }),
    150000
  );
  assert.equal(
    Core.computeGoalScheduledAmount({
      targetAmount: 500000,
      initialPaid: 100000,
    }),
    400000
  );

  let state = Core.createInitialState();
  // Past month executed -> must NOT carry over
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 50000,
    categoryId: 'alimentacion',
    date: '2026-11-10',
    status: 'executed',
  }).state;
  // Past month pending -> MUST carry over into 2026-12
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 400000,
    categoryId: 'deudas',
    note: 'Deuda nov',
    date: '2026-11-25',
    status: 'pending',
  }).state;
  // Current month executed
  state = Core.addTransaction(state, {
    type: 'income',
    amount: 1000000,
    categoryId: 'salario',
    date: '2026-12-01',
    status: 'executed',
  }).state;
  // Future month pending -> must NOT carry over into 2026-12
  state = Core.addTransaction(state, {
    type: 'expense',
    amount: 200000,
    categoryId: 'deudas',
    date: '2027-01-05',
    status: 'pending',
  }).state;

  const decStrict = Core.filterTransactions(state.transactions, { monthKey: '2026-12' });
  assert.equal(decStrict.length, 1);

  const decCarry = Core.filterTransactions(state.transactions, {
    monthKey: '2026-12',
    carryOverPending: true,
  });
  assert.equal(decCarry.length, 2);
  assert.ok(decCarry.some((t) => t.note === 'Deuda nov'));

  const summary = Core.computeSummary(decCarry);
  assert.equal(summary.balance, 1000000);
  assert.equal(summary.pendingExpense, 400000);
  assert.equal(summary.projectedBalance, 600000);
});
