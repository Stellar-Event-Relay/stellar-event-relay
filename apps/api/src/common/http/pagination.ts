import { ApiError } from './api-error';

export interface CursorValue {
  createdAt: Date;
  id: string;
}

export function encodeCursor(value: CursorValue): string {
  return Buffer.from(
    JSON.stringify({ t: value.createdAt.toISOString(), i: value.id }),
    'utf8',
  ).toString('base64url');
}

export function decodeCursor(raw: string | undefined): CursorValue | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as {
      t?: unknown;
      i?: unknown;
    };
    if (typeof parsed.t !== 'string' || typeof parsed.i !== 'string') {
      throw new Error('invalid cursor shape');
    }
    const createdAt = new Date(parsed.t);
    if (Number.isNaN(createdAt.getTime())) {
      throw new Error('invalid cursor date');
    }
    return { createdAt, id: parsed.i };
  } catch {
    throw ApiError.badRequest('invalid_cursor', 'The pagination cursor is not valid');
  }
}

export function cursorWhere(cursor: CursorValue | null) {
  if (!cursor) {
    return undefined;
  }
  return {
    OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ],
  };
}
