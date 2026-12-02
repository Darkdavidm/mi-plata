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
});
