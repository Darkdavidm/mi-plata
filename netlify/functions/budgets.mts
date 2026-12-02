import type { Config, Context } from '@netlify/functions';
import { getUser } from '@netlify/identity';
import { getDatabase } from '@netlify/database';
import {
  DEFAULT_CATEGORIES,
  jsonResponse,
  readJsonBody,
  validatePositiveInt,
} from '../lib/domain.mts';

async function isExpenseCategoryAllowed(
  db: ReturnType<typeof getDatabase>,
  userId: string,
  categoryId: string
): Promise<boolean> {
  const def = DEFAULT_CATEGORIES.find((c) => c.id === categoryId && c.type === 'expense');
  if (def) return true;
  const rows = await db.sql`
    SELECT id FROM user_categories
    WHERE user_id = ${userId} AND id = ${categoryId} AND type = 'expense'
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

  if (req.method === 'PUT') {
    let body: { categoryId?: string; monthlyLimit?: number };
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 400);
    }

    const categoryId = String(context.params?.categoryId || body.categoryId || '').trim();
    if (!categoryId || !(await isExpenseCategoryAllowed(db, user.id, categoryId))) {
      return jsonResponse({ error: 'Selecciona una categoría de gastos válida.' }, 400);
    }

    const rawVal = Number(body.monthlyLimit || 0);
    if (!Number.isFinite(rawVal) || rawVal <= 0) {
      await db.sql`
        DELETE FROM category_budgets
        WHERE user_id = ${user.id} AND category_id = ${categoryId}
      `;
      return jsonResponse({ categoryId, monthlyLimit: null });
    }

    const monthlyLimit = validatePositiveInt(rawVal);
    if (monthlyLimit <= 0) {
      return jsonResponse({ error: 'El tope debe ser mayor a $ 0.' }, 400);
    }

    await db.sql`
      INSERT INTO category_budgets (user_id, category_id, monthly_limit, updated_at)
      VALUES (${user.id}, ${categoryId}, ${monthlyLimit}, ${new Date().toISOString()})
      ON CONFLICT (user_id, category_id)
      DO UPDATE SET monthly_limit = EXCLUDED.monthly_limit, updated_at = EXCLUDED.updated_at
    `;

    return jsonResponse({ categoryId, monthlyLimit });
  }

  if (req.method === 'DELETE') {
    const categoryId = String(context.params?.categoryId || '').trim();
    if (!categoryId) {
      return jsonResponse({ error: 'Falta la categoría.' }, 400);
    }

    await db.sql`
      DELETE FROM category_budgets
      WHERE user_id = ${user.id} AND category_id = ${categoryId}
    `;

    return jsonResponse({ deletedCategoryId: categoryId });
  }

  return jsonResponse({ error: 'Método no permitido.' }, 405);
};

export const config: Config = {
  path: ['/api/budgets', '/api/budgets/:categoryId'],
  method: ['PUT', 'DELETE'],
};
