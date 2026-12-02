import type { Config, Context } from '@netlify/functions';
import { getUser } from '@netlify/identity';
import { getDatabase } from '@netlify/database';
import {
  generateId,
  jsonResponse,
  readJsonBody,
  toIsoString,
  validatePositiveInt,
  type GoalDebtRecord,
  type GoalKind,
} from '../lib/domain.mts';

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

    const kind: GoalKind | null =
      body.kind === 'goal' ? 'goal' : body.kind === 'debt' ? 'debt' : null;
    if (!kind) {
      return jsonResponse({ error: 'El tipo debe ser deuda o meta.' }, 400);
    }

    const title =
      typeof body.title === 'string' ? body.title.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
    if (!title) {
      return jsonResponse({ error: 'Escribe un nombre para tu deuda o meta.' }, 400);
    }

    const targetAmount = validatePositiveInt(body.targetAmount);
    if (targetAmount <= 0) {
      return jsonResponse({ error: 'Ingresa un monto objetivo mayor a $ 0.' }, 400);
    }

    const rawInitial = Number(body.initialPaid || 0);
    const initialPaid =
      Number.isFinite(rawInitial) && rawInitial > 0 ? Math.round(rawInitial) : 0;

    let totalInstallments: number | null = null;
    let completedInstallments = 0;
    if (
      body.totalInstallments !== undefined &&
      body.totalInstallments !== null &&
      body.totalInstallments !== ''
    ) {
      const parsedTotal = Number(body.totalInstallments);
      if (!Number.isInteger(parsedTotal) || parsedTotal <= 0) {
        return jsonResponse({ error: 'El número de cuotas debe ser mayor a 0.' }, 400);
      }
      totalInstallments = parsedTotal;

      const parsedComp = Number(body.completedInstallments || 0);
      if (!Number.isInteger(parsedComp) || parsedComp < 0 || parsedComp > totalInstallments) {
        return jsonResponse({ error: 'Las cuotas ya pagadas no pueden superar el total.' }, 400);
      }
      completedInstallments = parsedComp;
    }

    const id = generateId(kind === 'debt' ? 'debt' : 'goal');
    const createdAt = new Date().toISOString();

    const rows = await db.sql`
      INSERT INTO goals_debts (id, user_id, kind, title, target_amount, initial_paid, total_installments, completed_installments, created_at)
      VALUES (${id}, ${user.id}, ${kind}, ${title}, ${targetAmount}, ${initialPaid}, ${totalInstallments}, ${completedInstallments}, ${createdAt})
      RETURNING id, kind, title, target_amount, initial_paid, total_installments, completed_installments, created_at
    `;

    const row = rows[0] as Record<string, unknown>;
    const goal: GoalDebtRecord = {
      id: String(row.id),
      kind: row.kind === 'goal' ? 'goal' : 'debt',
      title: String(row.title),
      targetAmount: Number(row.target_amount),
      initialPaid: Number(row.initial_paid || 0),
      totalInstallments:
        row.total_installments != null ? Number(row.total_installments) : null,
      completedInstallments: Number(row.completed_installments || 0),
      createdAt: toIsoString(row.created_at),
    };

    return jsonResponse({ goal }, 201);
  }

  if (req.method === 'DELETE') {
    const id = context.params?.id;
    if (!id) {
      return jsonResponse({ error: 'Falta el identificador.' }, 400);
    }

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'UPDATE transactions SET goal_id = NULL WHERE user_id = $1 AND goal_id = $2',
        [user.id, id]
      );
      await client.query(
        'UPDATE recurring_templates SET goal_id = NULL WHERE user_id = $1 AND goal_id = $2',
        [user.id, id]
      );
      const res = await client.query(
        'DELETE FROM goals_debts WHERE user_id = $1 AND id = $2 RETURNING id',
        [user.id, id]
      );
      await client.query('COMMIT');

      if (res.rowCount === 0) {
        return jsonResponse({ error: 'No se encontró el elemento.' }, 404);
      }
      return jsonResponse({ deletedId: id });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  return jsonResponse({ error: 'Método no permitido.' }, 405);
};

export const config: Config = {
  path: ['/api/goals', '/api/goals/:id'],
  method: ['POST', 'DELETE'],
};
