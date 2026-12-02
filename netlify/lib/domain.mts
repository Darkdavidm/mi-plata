export type TxType = 'income' | 'expense';
export type TxStatus = 'executed' | 'pending';
export type GoalKind = 'debt' | 'goal';

export interface CategoryRecord {
  id: string;
  name: string;
  type: TxType;
  color: string;
  icon: string;
  isDefault: boolean;
}

export interface TransactionRecord {
  id: string;
  type: TxType;
  amount: number;
  categoryId: string;
  note: string;
  date: string;
  status: TxStatus;
  paymentMethod: string;
  templateId?: string | null;
  goalId?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface RecurringTemplateRecord {
  id: string;
  type: TxType;
  amount: number;
  categoryId: string;
  note: string;
  dayOfMonth: number;
  paymentMethod: string;
  goalId?: string | null;
  createdAt: string;
}

export interface GoalDebtRecord {
  id: string;
  kind: GoalKind;
  title: string;
  targetAmount: number;
  initialPaid: number;
  totalInstallments: number | null;
  completedInstallments: number;
  createdAt: string;
}

export const PAYMENT_METHODS = [
  { id: 'efectivo', name: 'Efectivo', color: '#10B981', isCredit: false },
  { id: 'nequi', name: 'Nequi', color: '#EC4899', isCredit: false },
  { id: 'daviplata', name: 'Daviplata', color: '#EF4444', isCredit: false },
  { id: 'banco', name: 'Cuenta bancaria', color: '#3B82F6', isCredit: false },
  { id: 'credito', name: 'Tarjeta de crédito', color: '#8B5CF6', isCredit: true },
] as const;

export const PAYMENT_METHOD_IDS = new Set<string>(PAYMENT_METHODS.map((p) => p.id));

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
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

export const DEFAULT_CATEGORY_IDS = new Set(DEFAULT_CATEGORIES.map((c) => c.id));

export function normalizeStatus(raw: unknown): TxStatus {
  return raw === 'pending' ? 'pending' : 'executed';
}

export function normalizePaymentMethod(raw: unknown): string {
  return typeof raw === 'string' && PAYMENT_METHOD_IDS.has(raw) ? raw : 'efectivo';
}

export function clampDayInMonth(monthKey: string, dayOfMonth: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const maxDay = new Date(year, month, 0).getDate();
  const safeDay = Math.max(1, Math.min(dayOfMonth, maxDay));
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}

export function isValidDateISO(dateISO: unknown): dateISO is string {
  if (typeof dateISO !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return false;
  }
  const [y, m, d] = dateISO.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(y, m - 1, d);
  return probe.getFullYear() === y && probe.getMonth() === m - 1 && probe.getDate() === d;
}

export function normalizeHexColor(color: unknown): string {
  return typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#0F766E';
}

export function generateId(prefix = 'tx'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function sanitizeId(raw: unknown, prefix = 'tx'): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length > 0 && trimmed.length <= 80 && /^[A-Za-z0-9_-]+$/.test(trimmed)) {
      return trimmed;
    }
  }
  return generateId(prefix);
}

export function validatePositiveInt(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round(num);
  return Number.isSafeInteger(rounded) && rounded > 0 ? rounded : 0;
}

export function toIsoString(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

export async function readJsonBody<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error('Cuerpo JSON inválido.');
  }
}
