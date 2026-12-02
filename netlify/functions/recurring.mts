import type { Config, Context } from '@netlify/functions';
import { getUser } from '@netlify/identity';
import { getDatabase } from '@netlify/database';
import {
  DEFAULT_CATEGORIES,
  clampDayInMonth,
  generateId,
  jsonResponse,
  normalizePaymentMethod,
  readJsonBody,
  sanitizeId,
  toIsoString,
  validatePositiveInt,
  type RecurringTemplateRecord,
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

export default async (req: Request, context: Context) => {
  const user = await getUser();
  if (!user) {
    return jsonResponse({ error: 'Debes iniciar sesión para continuar.' }, 401);
  }

  const db = getDatabase();
  const url = new URL(req.url);

  if (req.method === 'POST' && url.pathname === '/api/recurring-generate') {
    let body: { monthKey?: string };
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 400);
    }

    const monthKey = typeof body.monthKey === 'string' ? body.monthKey.trim() : '';
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      return jsonResponse({ error: 'Selecciona un mes válido para generar los fijos.' }, 400);
    }

    const templates = await db.sql`
      SELECT id, type, amount, category_id, note, day_of_month, payment_method, goal_id
      FROM recurring_templates
      WHERE user_id = ${user.id}
      ORDER BY day_of_month ASC, created_at ASC
    `;

    const monthPrefix = `${monthKey}-%`;
    const existingRows = await db.sql`
      SELECT template_id FROM transactions
      WHERE user_id = ${user.id} AND tx_date LIKE ${monthPrefix} AND template_id IS NOT NULL
    `;
    const existingTemplateIds = new Set(
      existingRows.map((r: Record<string, unknown>) => String(r.template_id))
    );

    const created: TransactionRecord[] = [];
    let skippedCount = 0;

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const baseMs = Date.now();

      for (let i = 0; i < templates.length; i += 1) {
        const tpl = templates[i] as Record<string, unknown>;
        const tplId = String(tpl.id);
        if (existingTemplateIds.has(tplId)) {
          skippedCount += 1;
          continue;
        }

        const txId = generateId('tx');
        const type: TxType = tpl.type === 'income' ? 'income' : 'expense';
        const amount = Number(tpl.amount);
        const categoryId = String(tpl.category_id);
        const note = typeof tpl.note === 'string' ? tpl.note : '';
        const date = clampDayInMonth(monthKey, Number(tpl.day_of_month) || 1);
        const paymentMethod = normalizePaymentMethod(tpl.payment_method);
        const goalId = typeof tpl.goal_id === 'string' && tpl.goal_id ? tpl.goal_id : null;
        const createdAt = new Date(baseMs + i).toISOString();

        await client.query(
          `INSERT INTO transactions (id, user_id, type, amount, category_id, note, tx_date, status, payment_method, template_id, goal_id, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9, $10, $11)`,
          [txId, user.id, type, amount, categoryId, note, date, paymentMethod, tplId, goalId, createdAt]
        );

        const txObj: TransactionRecord = {
          id: txId,
          type,
          amount,
          categoryId,
          note,
          date,
          status: 'pending',
          paymentMethod,
          templateId: tplId,
          createdAt,
        };
        if (goalId) {
          txObj.goalId = goalId;
        }
        created.push(txObj);
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return jsonResponse({ created, skippedCount }, 201);
  }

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
      return jsonResponse({ error: 'Selecciona una categoría válida.' }, 400);
    }

    const note =
      typeof body.note === 'string' ? body.note.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
    if (!note) {
      return jsonResponse({ error: 'Escribe un nombre o descripción para este fijo.' }, 400);
    }

    const rawDay = Number(body.dayOfMonth);
    const dayOfMonth = Number.isInteger(rawDay) ? rawDay : Math.round(rawDay);
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
      return jsonResponse({ error: 'El día del mes debe estar entre 1 y 31.' }, 400);
    }

    const paymentMethod = normalizePaymentMethod(body.paymentMethod);
    const goalId =
      typeof body.goalId === 'string' && body.goalId.trim()
        ? sanitizeId(body.goalId, 'goal')
        : null;
    const id = generateId('rec');
    const createdAt = new Date().toISOString();

    const rows = await db.sql`
      INSERT INTO recurring_templates (id, user_id, type, amount, category_id, note, day_of_month, payment_method, goal_id, created_at)
      VALUES (${id}, ${user.id}, ${type}, ${amount}, ${categoryId}, ${note}, ${dayOfMonth}, ${paymentMethod}, ${goalId}, ${createdAt})
      RETURNING id, type, amount, category_id, note, day_of_month, payment_method, goal_id, created_at
    `;

    const row = rows[0] as Record<string, unknown>;
    const template: RecurringTemplateRecord = {
      id: String(row.id),
      type: row.type === 'income' ? 'income' : 'expense',
      amount: Number(row.amount),
      categoryId: String(row.category_id),
      note: String(row.note),
      dayOfMonth: Number(row.day_of_month),
      paymentMethod: normalizePaymentMethod(row.payment_method),
      createdAt: toIsoString(row.created_at),
    };
    if (typeof row.goal_id === 'string' && row.goal_id) {
      template.goalId = row.goal_id;
    }

    return jsonResponse({ template }, 201);
  }

  if (req.method === 'DELETE') {
    const id = context.params?.id;
    if (!id) {
      return jsonResponse({ error: 'Falta el identificador del movimiento fijo.' }, 400);
    }

    const rows = await db.sql`
      DELETE FROM recurring_templates
      WHERE user_id = ${user.id} AND id = ${id}
      RETURNING id
    `;

    if (rows.length === 0) {
      return jsonResponse({ error: 'No se encontró el movimiento fijo.' }, 404);
    }

    return jsonResponse({ deletedId: String((rows[0] as Record<string, unknown>).id) });
  }

  return jsonResponse({ error: 'Método no permitido.' }, 405);
};

export const config: Config = {
  path: ['/api/recurring', '/api/recurring/:id', '/api/recurring-generate'],
  method: ['POST', 'DELETE'],
};
