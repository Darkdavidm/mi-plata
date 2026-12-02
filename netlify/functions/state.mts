import type { Config, Context } from '@netlify/functions';
import { getUser } from '@netlify/identity';
import { getDatabase } from '@netlify/database';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_CATEGORY_IDS,
  isValidDateISO,
  jsonResponse,
  normalizeHexColor,
  normalizeStatus,
  readJsonBody,
  sanitizeId,
  toIsoString,
  validatePositiveInt,
  type CategoryRecord,
  type RecurringTemplateRecord,
  type TransactionRecord,
  type TxType,
} from '../lib/domain.mts';

export default async (req: Request, _context: Context) => {
  const user = await getUser();
  if (!user) {
    return jsonResponse({ error: 'Debes iniciar sesión para continuar.' }, 401);
  }

  const db = getDatabase();

  if (req.method === 'GET') {
    const catRows = await db.sql`
      SELECT id, name, type, color, icon
      FROM user_categories
      WHERE user_id = ${user.id}
      ORDER BY created_at ASC, name ASC
    `;

    const txRows = await db.sql`
      SELECT id, type, amount, category_id, note, tx_date, status, template_id, created_at, updated_at
      FROM transactions
      WHERE user_id = ${user.id}
      ORDER BY tx_date DESC, created_at DESC
    `;

    const recRows = await db.sql`
      SELECT id, type, amount, category_id, note, day_of_month, created_at
      FROM recurring_templates
      WHERE user_id = ${user.id}
      ORDER BY day_of_month ASC, created_at ASC
    `;

    const customCategories: CategoryRecord[] = catRows.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      name: String(row.name),
      type: row.type === 'income' ? 'income' : 'expense',
      color: normalizeHexColor(row.color),
      icon: typeof row.icon === 'string' && row.icon ? row.icon : 'tag',
      isDefault: false,
    }));

    const transactions: TransactionRecord[] = txRows.map((row: Record<string, unknown>) => {
      const tx: TransactionRecord = {
        id: String(row.id),
        type: row.type === 'income' ? 'income' : 'expense',
        amount: Number(row.amount),
        categoryId: String(row.category_id),
        note: typeof row.note === 'string' ? row.note : '',
        date: String(row.tx_date),
        status: normalizeStatus(row.status),
        createdAt: toIsoString(row.created_at),
      };
      if (typeof row.template_id === 'string' && row.template_id) {
        tx.templateId = row.template_id;
      }
      if (row.updated_at) {
        tx.updatedAt = toIsoString(row.updated_at);
      }
      return tx;
    });

    const recurringTemplates: RecurringTemplateRecord[] = recRows.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      type: row.type === 'income' ? 'income' : 'expense',
      amount: Number(row.amount),
      categoryId: String(row.category_id),
      note: typeof row.note === 'string' ? row.note : '',
      dayOfMonth: Number(row.day_of_month) || 1,
      createdAt: toIsoString(row.created_at),
    }));

    const userName =
      user.name ||
      (typeof user.userMetadata?.full_name === 'string' ? user.userMetadata.full_name : '') ||
      '';

    return jsonResponse({
      user: {
        id: user.id,
        email: user.email ?? '',
        name: userName,
      },
      categories: [...DEFAULT_CATEGORIES, ...customCategories],
      transactions,
      recurringTemplates,
    });
  }

  if (req.method === 'POST') {
    let body: {
      mode?: string;
      categories?: Array<Record<string, unknown>>;
      transactions?: Array<Record<string, unknown>>;
      recurringTemplates?: Array<Record<string, unknown>>;
    };

    try {
      body = await readJsonBody(req);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 400);
    }

    const mode = body.mode === 'replace' ? 'replace' : 'merge';
    const rawCategories = Array.isArray(body.categories) ? body.categories : [];
    const rawTransactions = Array.isArray(body.transactions) ? body.transactions : [];
    const rawRecurring = Array.isArray(body.recurringTemplates) ? body.recurringTemplates : [];

    if (rawCategories.length > 100 || rawTransactions.length > 5000 || rawRecurring.length > 200) {
      return jsonResponse({ error: 'El respaldo excede el tamaño máximo permitido.' }, 400);
    }

    const validCategories = new Map<string, CategoryRecord>();
    for (const def of DEFAULT_CATEGORIES) {
      validCategories.set(def.id, def);
    }

    const customToInsert: CategoryRecord[] = [];
    for (const item of rawCategories) {
      if (!item || typeof item !== 'object') continue;
      const id = sanitizeId(item.id, 'cat');
      if (DEFAULT_CATEGORY_IDS.has(id)) continue;
      const type: TxType | null =
        item.type === 'income' ? 'income' : item.type === 'expense' ? 'expense' : null;
      const name =
        typeof item.name === 'string' ? item.name.trim().replace(/\s+/g, ' ').slice(0, 36) : '';
      if (!type || !name) continue;

      const cat: CategoryRecord = {
        id,
        name,
        type,
        color: normalizeHexColor(item.color),
        icon: typeof item.icon === 'string' && item.icon ? item.icon : 'tag',
        isDefault: false,
      };
      validCategories.set(id, cat);
      customToInsert.push(cat);
    }

    const txToInsert: TransactionRecord[] = [];
    for (const item of rawTransactions) {
      if (!item || typeof item !== 'object') {
        return jsonResponse({ error: 'Uno de los movimientos es inválido.' }, 400);
      }
      const type: TxType | null =
        item.type === 'income' ? 'income' : item.type === 'expense' ? 'expense' : null;
      const amount = validatePositiveInt(item.amount);
      if (!type || amount <= 0 || !isValidDateISO(item.date)) {
        return jsonResponse({ error: 'Uno de los movimientos tiene datos inválidos.' }, 400);
      }
      const rawCatId = typeof item.categoryId === 'string' ? item.categoryId : '';
      const matchedCat = validCategories.get(rawCatId);
      const fallbackCat = type === 'income' ? 'otros_ingresos' : 'otros_gastos';
      const categoryId = matchedCat && matchedCat.type === type ? matchedCat.id : fallbackCat;
      const templateId =
        typeof item.templateId === 'string' && item.templateId.trim()
          ? sanitizeId(item.templateId, 'rec')
          : null;

      txToInsert.push({
        id: sanitizeId(item.id, 'tx'),
        type,
        amount,
        categoryId,
        note: typeof item.note === 'string' ? item.note.trim().slice(0, 140) : '',
        date: item.date,
        status: normalizeStatus(item.status),
        templateId,
        createdAt: toIsoString(item.createdAt),
      });
    }

    const recurringToInsert: RecurringTemplateRecord[] = [];
    for (const item of rawRecurring) {
      if (!item || typeof item !== 'object') continue;
      const type: TxType | null =
        item.type === 'income' ? 'income' : item.type === 'expense' ? 'expense' : null;
      const amount = validatePositiveInt(item.amount);
      const note =
        typeof item.note === 'string' ? item.note.trim().replace(/\s+/g, ' ').slice(0, 100) : '';
      if (!type || amount <= 0 || !note) continue;
      const rawDay = Number(item.dayOfMonth);
      const dayOfMonth = Number.isInteger(rawDay) && rawDay >= 1 && rawDay <= 31 ? rawDay : 1;
      const rawCatId = typeof item.categoryId === 'string' ? item.categoryId : '';
      const matchedCat = validCategories.get(rawCatId);
      const fallbackCat = type === 'income' ? 'otros_ingresos' : 'otros_gastos';
      const categoryId = matchedCat && matchedCat.type === type ? matchedCat.id : fallbackCat;

      recurringToInsert.push({
        id: sanitizeId(item.id, 'rec'),
        type,
        amount,
        categoryId,
        note,
        dayOfMonth,
        createdAt: toIsoString(item.createdAt),
      });
    }

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      if (mode === 'replace') {
        await client.query('DELETE FROM transactions WHERE user_id = $1', [user.id]);
        await client.query('DELETE FROM user_categories WHERE user_id = $1', [user.id]);
        await client.query('DELETE FROM recurring_templates WHERE user_id = $1', [user.id]);
      }

      for (const cat of customToInsert) {
        await client.query(
          `INSERT INTO user_categories (id, user_id, name, type, color, icon)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (user_id, id) DO NOTHING`,
          [cat.id, user.id, cat.name, cat.type, cat.color, cat.icon]
        );
      }

      for (const tpl of recurringToInsert) {
        await client.query(
          `INSERT INTO recurring_templates (id, user_id, type, amount, category_id, note, day_of_month, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (user_id, id) DO NOTHING`,
          [tpl.id, user.id, tpl.type, tpl.amount, tpl.categoryId, tpl.note, tpl.dayOfMonth, tpl.createdAt]
        );
      }

      for (const tx of txToInsert) {
        await client.query(
          `INSERT INTO transactions (id, user_id, type, amount, category_id, note, tx_date, status, template_id, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (user_id, id) DO NOTHING`,
          [
            tx.id,
            user.id,
            tx.type,
            tx.amount,
            tx.categoryId,
            tx.note,
            tx.date,
            tx.status,
            tx.templateId ?? null,
            tx.createdAt,
          ]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return jsonResponse({
      ok: true,
      importedTransactions: txToInsert.length,
      importedCategories: customToInsert.length,
      importedRecurring: recurringToInsert.length,
    });
  }

  if (req.method === 'DELETE') {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM transactions WHERE user_id = $1', [user.id]);
      await client.query('DELETE FROM user_categories WHERE user_id = $1', [user.id]);
      await client.query('DELETE FROM recurring_templates WHERE user_id = $1', [user.id]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Método no permitido.' }, 405);
};

export const config: Config = {
  path: '/api/state',
  method: ['GET', 'POST', 'DELETE'],
};
