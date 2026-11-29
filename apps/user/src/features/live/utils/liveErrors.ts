export function getLiveErrorMessage(err: any, fallback = 'Something went wrong'): string {
  if (!err) return fallback
  if (typeof err === 'string') return err
  if (err.message) return err.message
  if (err.error?.message) return err.error.message
  return fallback
}
