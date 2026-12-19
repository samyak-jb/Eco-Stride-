export function isQuotaOrAuthError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toUpperCase();
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OVERQUOTAMAPERROR') ||
    msg.includes('QUOTAEXCEEDEDERROR') ||
    msg.includes('QUOTA') ||
    msg.includes('429') ||
    msg.includes('REQUEST_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('BILLING')
  );
}

export function emitQuotaExceeded(): void {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
}
