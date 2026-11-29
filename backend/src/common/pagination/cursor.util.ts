export function encodeCursor(createdAt: Date | null, id: number): string {
  return Buffer.from(JSON.stringify({ c: createdAt ? createdAt.toISOString() : null, i: id })).toString('base64')
}

export function decodeCursor(cursor: string): [Date | null, number | null] {
  try {
    const payload = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'))
    return [payload.c ? new Date(payload.c) : null, payload.i ?? null]
  } catch {
    return [null, null]
  }
}

export function encodeCursorP(publishedAt: Date | null, id: number): string {
  return Buffer.from(JSON.stringify({ p: publishedAt ? publishedAt.toISOString() : null, i: id })).toString('base64')
}

export function decodeCursorP(cursor: string): [Date | null, number | null] {
  try {
    const payload = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'))
    return [payload.p ? new Date(payload.p) : null, payload.i ?? null]
  } catch {
    return [null, null]
  }
}
