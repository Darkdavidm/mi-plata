import type { Config, Context } from '@netlify/functions';
import { getUser } from '@netlify/identity';
import { getDatabase } from '@netlify/database';
import {
  generateId,
  isValidDateISO,
  jsonResponse,
  normalizePaymentMethod,
  readJsonBody,
  toIsoString,
  validatePositiveInt,
  type GoalDebtRecord,
  type GoalKind,
  type RecurringTemplateRecord,
  type TransactionRecord,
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

    const createPending = Boolean(body.createPending);
    const pendingAmount = createPending ? validatePositiveInt(body.pendingAmount) : 0;
    const pendingDate = isValidDateISO(body.pendingDate) ? body.pendingDate : null;
    const pendingPaymentMethod = normalizePaymentMethod(body.pendingPaymentMethod);
    const alsoCreateRecurring = createPending && Boolean(body.alsoCreateRecurring);
    const parsedRecDay = Number(body.recurringDay || (pendingDate ? Number(pendingDate.slice(8, 10)) : 1));
    const recurringDay =
      Number.isInteger(parsedRecDay) && parsedRecDay >= 1 && parsedRecDay <= 31 ? parsedRecDay : 1;

    if (createPending && pendingAmount > 0 && !pendingDate) {
      return jsonResponse({ error: 'Fecha inválida para el movimiento pendiente.' }, 400);
    }

    const goalId = generateId(kind === 'debt' ? 'debt' : 'goal');
    const createdAt = new Date().toISOString();
    const categoryId = kind === 'debt' ? 'deudas' : 'otros_gastos';
    const note = kind === 'debt' ? `Cuota ${title}` : `Meta ${title}`;

    let goal: GoalDebtRecord | null = null;
    let transaction: TransactionRecord | null = null;
    let recurringTemplate: RecurringTemplateRecord | null = null;

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      const goalRes = await client.query(
        `INSERT INTO goals_debts (id, user_id, kind, title, target_amount, initial_paid, total_installments, completed_installments, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, kind, title, target_amount, initial_paid, total_installments, completed_installments, created_at`,
        [
          goalId,
          user.id,
          kind,
          title,
          targetAmount,
          initialPaid,
          totalInstallments,
          completedInstallments,
          createdAt,
        ]
      );
      const grow = goalRes.rows[0] as Record<string, unknown>;
      goal = {
        id: String(grow.id),
        kind: grow.kind === 'goal' ? 'goal' : 'debt',
        title: String(grow.title),
        targetAmount: Number(grow.target_amount),
        initialPaid: Number(grow.initial_paid || 0),
        totalInstallments:
          grow.total_installments != null ? Number(grow.total_installments) : null,
        completedInstallments: Number(grow.completed_installments || 0),
        createdAt: toIsoString(grow.created_at),
      };

      if (createPending && pendingAmount > 0 && pendingDate) {
        let templateId: string | null = null;

        if (alsoCreateRecurring) {
          templateId = generateId('rec');
          const recCreatedAt = new Date(Date.now() + 1).toISOString();
          await client.query(
            `INSERT INTO recurring_templates (id, user_id, type, amount, category_id, note, day_of_month, payment_method, goal_id, created_at)
             VALUES ($1, $2, 'expense', $3, $4, $5, $6, $7, $8, $9)`,
            [
              templateId,
              user.id,
              pendingAmount,
              categoryId,
              note,
              recurringDay,
              pendingPaymentMethod,
              goalId,
              recCreatedAt,
            ]
          );
          recurringTemplate = {
            id: templateId,
            type: 'expense',
            amount: pendingAmount,
            categoryId,
            note,
            dayOfMonth: recurringDay,
            paymentMethod: pendingPaymentMethod,
            goalId,
            createdAt: recCreatedAt,
          };
        }

        const txId = generateId('tx');
        const txCreatedAt = new Date(Date.now() + 2).toISOString();
        await client.query(
          `INSERT INTO transactions (id, user_id, type, amount, category_id, note, tx_date, status, payment_method, template_id, goal_id, created_at)
           VALUES ($1, $2, 'expense', $3, $4, $5, $6, 'pending', $7, $8, $9, $10)`,
          [
            txId,
            user.id,
            pendingAmount,
            categoryId,
            note,
            pendingDate,
            pendingPaymentMethod,
            templateId,
            goalId,
            txCreatedAt,
          ]
        );
        transaction = {
          id: txId,
          type: 'expense',
          amount: pendingAmount,
          categoryId,
          note,
          date: pendingDate,
          status: 'pending',
          paymentMethod: pendingPaymentMethod,
          goalId,
          createdAt: txCreatedAt,
        };
        if (templateId) {
          transaction.templateId = templateId;
        }
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return jsonResponse({ goal, transaction, recurringTemplate }, 201);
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
