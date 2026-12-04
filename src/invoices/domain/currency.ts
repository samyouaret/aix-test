/**
 * Resolve a currency written as a code or symbol into an ISO 4217 code.
 * Returns null when it cannot be resolved to a known code.
 */
const SYMBOL_MAP: Record<string, string> = {
  // Saudi riyal
  SAR: 'SAR',
  SR: 'SAR',
  'S.R.': 'SAR',
  '﷼': 'SAR',
  // US dollar
  USD: 'USD',
  $: 'USD',
  US$: 'USD',
  USD$: 'USD',
  // Euro
  EUR: 'EUR',
  '€': 'EUR',
  // Algerian dinar
  DZD: 'DZD',
  DA: 'DZD',
  'دج': 'DZD',
  // Others commonly seen on regional invoices
  GBP: 'GBP',
  '£': 'GBP',
  AED: 'AED',
  'د.إ': 'AED',
  MAD: 'MAD',
  DH: 'MAD',
  TND: 'TND',
  DT: 'TND',
  KWD: 'KWD',
  BHD: 'BHD',
  QAR: 'QAR',
  OMR: 'OMR',
  JOD: 'JOD',
  EGP: 'EGP',
};

const KNOWN_ISO = new Set([
  'AED', 'SAR', 'KWD', 'BHD', 'QAR', 'OMR', 'JOD', 'EGP', 'MAD', 'DZD', 'TND', 'LYD',
  'USD', 'EUR', 'GBP', 'CHF', 'JPY', 'CNY', 'CAD', 'AUD', 'INR', 'TRY', 'PKR',
]);

export function toIsoCurrency(input: string | null | undefined): string | null {
  if (input == null) return null;
  const raw = input.trim();
  if (!raw) return null;

  const upper = raw.toUpperCase();
  if (SYMBOL_MAP[upper]) return SYMBOL_MAP[upper];

  const compact = upper.replace(/\s+/g, '');
  if (SYMBOL_MAP[compact]) return SYMBOL_MAP[compact];

  if (/^[A-Z]{3}$/.test(compact) && KNOWN_ISO.has(compact)) return compact;

  return null;
}
