import { Component, computed, input } from '@angular/core';

type Tone = 'success' | 'neutral' | 'warn' | 'danger' | 'info';

const TONE_MAP: Record<string, Tone> = {
  active: 'success',
  inactive: 'neutral',
  blacklisted: 'danger',
  true: 'success',
  false: 'neutral',
};

/**
 * Single source of truth for status colours (vendor status, active flags, PO
 * states later). Pass a label + optional explicit tone.
 */
@Component({
  selector: 'app-status-chip',
  template: `<span class="chip chip--{{ resolvedTone() }}">{{ label() }}</span>`,
  styles: [
    `
      .chip {
        display: inline-flex;
        align-items: center;
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 600;
        text-transform: capitalize;
        line-height: 1.4;
      }
      .chip--success {
        background: color-mix(in srgb, #2e7d32 16%, transparent);
        color: #2e7d32;
      }
      .chip--warn {
        background: color-mix(in srgb, #ed6c02 18%, transparent);
        color: #b45309;
      }
      .chip--danger {
        background: color-mix(in srgb, var(--mat-sys-error) 16%, transparent);
        color: var(--mat-sys-error);
      }
      .chip--info {
        background: color-mix(in srgb, #0ea5e9 16%, transparent);
        color: #0369a1;
      }
      .chip--neutral {
        background: var(--mat-sys-surface-container-high);
        color: var(--mat-sys-on-surface-variant);
      }
    `,
  ],
})
export class StatusChipComponent {
  readonly label = input.required<string>();
  readonly value = input<string>('');
  /** Explicit tone (accepts any string; unknown falls back to neutral styling). */
  readonly tone = input<string>('');

  protected readonly resolvedTone = computed<string>(() => {
    if (this.tone()) {
      return this.tone();
    }
    const key = (this.value() || this.label()).toLowerCase();
    return TONE_MAP[key] ?? 'neutral';
  });
}
