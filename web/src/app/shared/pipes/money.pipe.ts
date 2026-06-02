import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formats a decimal money string/number (the API sends NUMERIC as a string) as
 * a localized currency value. Defaults to USD; pass a code to override.
 */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: string | number | null | undefined, currency = 'USD'): string {
    if (value === null || value === undefined || value === '') {
      return '—';
    }
    const amount = typeof value === 'string' ? Number.parseFloat(value) : value;
    if (Number.isNaN(amount)) {
      return '—';
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(amount);
  }
}
