import type { Config, Context } from '@netlify/functions';
import { getUser } from '@netlify/identity';
import { getDatabase } from '@netlify/database';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_CATEGORY_IDS,
  generateId,
  jsonResponse,
  normalizeHexColor,
  readJsonBody,
  type TxType,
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

    const type: TxType | null =
      body.type === 'income' ? 'income' : body.type === 'expense' ? 'expense' : null;
    if (!type) {
      return jsonResponse({ error: 'El tipo de categoría debe ser ingreso o gasto.' }, 400);
    }

    const cleanName =
      typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ').slice(0, 36) : '';
    if (!cleanName) {
      return jsonResponse({ error: 'Escribe un nombre para la categoría.' }, 400);
    }

    const duplicateDefault = DEFAULT_CATEGORIES.some(
      (c) => c.type === type && c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicateDefault) {
      return jsonResponse({ error: `Ya existe una categoría llamada "${cleanName}".` }, 400);
    }

    const existingCustom = await db.sql`
      SELECT name FROM user_categories
      WHERE user_id = ${user.id} AND type = ${type} AND LOWER(name) = LOWER(${cleanName})
      LIMIT 1
    `;
    if (existingCustom.length > 0) {
      return jsonResponse({ error: `Ya existe una categoría llamada "${cleanName}".` }, 400);
    }

    const id = generateId('cat');
    const color = normalizeHexColor(body.color);
    const icon = 'tag';

    await db.sql`
      INSERT INTO user_categories (id, user_id, name, type, color, icon)
      VALUES (${id}, ${user.id}, ${cleanName}, ${type}, ${color}, ${icon})
    `;

    return jsonResponse(
      {
        category: {
          id,
          name: cleanName,
          type,
          color,
          icon,
          isDefault: false,
        },
      },
      201
    );
  }

  if (req.method === 'DELETE') {
    const id = context.params?.id;
    if (!id) {
      return jsonResponse({ error: 'Falta el identificador de la categoría.' }, 400);
    }

    if (DEFAULT_CATEGORY_IDS.has(id)) {
      return jsonResponse({ error: 'Las categorías base no se pueden eliminar.' }, 400);
    }

    const inUse = await db.sql`
      SELECT id FROM transactions
      WHERE user_id = ${user.id} AND category_id = ${id}
      LIMIT 1
    `;
    if (inUse.length > 0) {
      return jsonResponse(
        { error: 'No puedes eliminar una categoría que ya tiene movimientos registrados.' },
        400
      );
    }

    const deleted = await db.sql`
      DELETE FROM user_categories
      WHERE user_id = ${user.id} AND id = ${id}
      RETURNING id
    `;

    if (deleted.length === 0) {
      return jsonResponse({ error: 'No se encontró la categoría.' }, 404);
    }

    return jsonResponse({ deletedId: String((deleted[0] as Record<string, unknown>).id) });
  }

  return jsonResponse({ error: 'Método no permitido.' }, 405);
};

export const config: Config = {
  path: ['/api/categories', '/api/categories/:id'],
  method: ['POST', 'DELETE'],
};
