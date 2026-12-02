import type { Config, Context } from '@netlify/functions';
import { getUser } from '@netlify/identity';
import { getDatabase } from '@netlify/database';
import {
  DEFAULT_CATEGORIES,
  isValidDateISO,
  jsonResponse,
  normalizePaymentMethod,
  normalizeStatus,
  readJsonBody,
  sanitizeId,
  toIsoString,
  validatePositiveInt,
  type TransactionRecord,
  type TxType,
} from '../lib/domain.mts';

async function isCategoryAllowed(
  db: ReturnType<typeof getDatabase>,
  userId: string,
  categoryId: string,
  type: TxType
): Promise<boolean> {
  const def = DEFAULT_CATEGORIES.find((c) => c.id === categoryId);
  if (def) {
    return def.type === type;
  }
  const rows = await db.sql`
    SELECT id FROM user_categories
    WHERE user_id = ${userId} AND id = ${categoryId} AND type = ${type}
    LIMIT 1
  `;
  return rows.length > 0;
}

function mapTransactionRow(row: Record<string, unknown>): TransactionRecord {
  const tx: TransactionRecord = {
    id: String(row.id),
    type: row.type === 'income' ? 'income' : 'expense',
    amount: Number(row.amount),
    categoryId: String(row.category_id),
    note: typeof row.note === 'string' ? row.note : '',
    date: String(row.tx_date),
    status: normalizeStatus(row.status),
    paymentMethod: normalizePaymentMethod(row.payment_method),
    createdAt: toIsoString(row.created_at),
  };
  if (typeof row.template_id === 'string' && row.template_id) {
    tx.templateId = row.template_id;
  }
  if (typeof row.goal_id === 'string' && row.goal_id) {
    tx.goalId = row.goal_id;
  }
  if (row.updated_at) {
    tx.updatedAt = toIsoString(row.updated_at);
  }
  return tx;
}

export default async (req: Request, context: Context) => {
  const user = await getUser();
  if (!user) {
    return jsonResponse({ error: 'Debes iniciar sesión para continuar.' }, 401);
  }

  const db = getDatabase();

  if (req.method === 'POST') {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 400);
    }

    const type: TxType | null =
      body.type === 'income' ? 'income' : body.type === 'expense' ? 'expense' : null;
    if (!type) {
      return jsonResponse({ error: 'El tipo debe ser ingreso o gasto.' }, 400);
    }

    const amount = validatePositiveInt(body.amount);
    if (amount <= 0) {
      return jsonResponse({ error: 'Ingresa un monto mayor a $ 0.' }, 400);
    }

    const categoryId = typeof body.categoryId === 'string' ? body.categoryId.trim() : '';
    if (!categoryId || !(await isCategoryAllowed(db, user.id, categoryId, type))) {
      return jsonResponse({ error: 'Selecciona una categoría válida para este movimiento.' }, 400);
    }

    if (!isValidDateISO(body.date)) {
      return jsonResponse({ error: 'Ingresa una fecha válida.' }, 400);
    }

    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 140) : '';
    const status = normalizeStatus(body.status);
    const paymentMethod = normalizePaymentMethod(body.paymentMethod);
    const templateId =
      typeof body.templateId === 'string' && body.templateId.trim()
        ? sanitizeId(body.templateId, 'rec')
        : null;
    const goalId =
      typeof body.goalId === 'string' && body.goalId.trim()
        ? sanitizeId(body.goalId, 'goal')
        : null;
    const id = sanitizeId(body.id, 'tx');
    const createdAt = body.createdAt ? toIsoString(body.createdAt) : new Date().toISOString();

    const rows = await db.sql`
      INSERT INTO transactions (id, user_id, type, amount, category_id, note, tx_date, status, payment_method, template_id, goal_id, created_at)
      VALUES (${id}, ${user.id}, ${type}, ${amount}, ${categoryId}, ${note}, ${body.date}, ${status}, ${paymentMethod}, ${templateId}, ${goalId}, ${createdAt})
      ON CONFLICT (user_id, id) DO UPDATE
      SET type = EXCLUDED.type,
          amount = EXCLUDED.amount,
          category_id = EXCLUDED.category_id,
          note = EXCLUDED.note,
          tx_date = EXCLUDED.tx_date,
          status = EXCLUDED.status,
          payment_method = EXCLUDED.payment_method,
          template_id = EXCLUDED.template_id,
          goal_id = EXCLUDED.goal_id
      RETURNING id, type, amount, category_id, note, tx_date, status, payment_method, template_id, goal_id, created_at, updated_at
    `;

    return jsonResponse({ transaction: mapTransactionRow(rows[0] as Record<string, unknown>) }, 201);
  }

  const id = context.params?.id;
  if (!id) {
    return jsonResponse({ error: 'Falta el identificador del movimiento.' }, 400);
  }

  if (req.method === 'PATCH') {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 400);
    }

    if (body.status !== 'executed' && body.status !== 'pending') {
      return jsonResponse({ error: 'Estado inválido.' }, 400);
    }

    let nextDate: string | null = null;
    if (body.date !== undefined && body.date !== null && body.date !== '') {
      if (!isValidDateISO(body.date)) {
        return jsonResponse({ error: 'Fecha inválida.' }, 400);
      }
      nextDate = body.date;
    }

    const updatedAt = new Date().toISOString();
    const rows = nextDate
      ? await db.sql`
          UPDATE transactions
          SET status = ${body.status},
              tx_date = ${nextDate},
              updated_at = ${updatedAt}
          WHERE user_id = ${user.id} AND id = ${id}
          RETURNING id, type, amount, category_id, note, tx_date, status, payment_method, template_id, goal_id, created_at, updated_at
        `
      : await db.sql`
          UPDATE transactions
          SET status = ${body.status},
              updated_at = ${updatedAt}
          WHERE user_id = ${user.id} AND id = ${id}
          RETURNING id, type, amount, category_id, note, tx_date, status, payment_method, template_id, goal_id, created_at, updated_at
        `;

    if (rows.length === 0) {
      return jsonResponse({ error: 'No se encontró el movimiento.' }, 404);
    }

    return jsonResponse({ transaction: mapTransactionRow(rows[0] as Record<string, unknown>) });
  }

  if (req.method === 'PUT') {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 400);
    }

    const type: TxType | null =
      body.type === 'income' ? 'income' : body.type === 'expense' ? 'expense' : null;
    if (!type) {
      return jsonResponse({ error: 'El tipo debe ser ingreso o gasto.' }, 400);
    }

    const amount = validatePositiveInt(body.amount);
    if (amount <= 0) {
      return jsonResponse({ error: 'Ingresa un monto mayor a $ 0.' }, 400);
    }

    const categoryId = typeof body.categoryId === 'string' ? body.categoryId.trim() : '';
    if (!categoryId || !(await isCategoryAllowed(db, user.id, categoryId, type))) {
      return jsonResponse({ error: 'Selecciona una categoría válida para este movimiento.' }, 400);
    }

    if (!isValidDateISO(body.date)) {
      return jsonResponse({ error: 'Ingresa una fecha válida.' }, 400);
    }

    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 140) : '';
    const status = normalizeStatus(body.status);
    const paymentMethod = normalizePaymentMethod(body.paymentMethod);
    const goalId =
      typeof body.goalId === 'string' && body.goalId.trim()
        ? sanitizeId(body.goalId, 'goal')
        : null;
    const updatedAt = new Date().toISOString();

    const rows = await db.sql`
      UPDATE transactions
      SET type = ${type},
          amount = ${amount},
          category_id = ${categoryId},
          note = ${note},
          tx_date = ${body.date},
          status = ${status},
          payment_method = ${paymentMethod},
          goal_id = ${goalId},
          updated_at = ${updatedAt}
      WHERE user_id = ${user.id} AND id = ${id}
      RETURNING id, type, amount, category_id, note, tx_date, status, payment_method, template_id, goal_id, created_at, updated_at
    `;

    if (rows.length === 0) {
      return jsonResponse({ error: 'No se encontró el movimiento a editar.' }, 404);
    }

    return jsonResponse({ transaction: mapTransactionRow(rows[0] as Record<string, unknown>) });
  }

  if (req.method === 'DELETE') {
    const rows = await db.sql`
      DELETE FROM transactions
      WHERE user_id = ${user.id} AND id = ${id}
      RETURNING id
    `;

    if (rows.length === 0) {
      return jsonResponse({ error: 'No se encontró el movimiento.' }, 404);
    }

    return jsonResponse({ deletedId: String((rows[0] as Record<string, unknown>).id) });
  }

  return jsonResponse({ error: 'Método no permitido.' }, 405);
};

export const config: Config = {
  path: ['/api/transactions', '/api/transactions/:id'],
  method: ['POST', 'PUT', 'PATCH', 'DELETE'],
};
