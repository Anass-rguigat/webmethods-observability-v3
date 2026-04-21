/** Strips HTML-like tags and trims; use before sending credentials to the API. */
export function sanitizePlainText(value: string): string {
  return value.replace(/<[^>]*>/g, '').trim();
}
