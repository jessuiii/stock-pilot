import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Compact KPI card used across the dashboard. Presentational only — all values
 * come from inputs so it stays reusable and trivially testable.
 */
@Component({
  selector: 'app-stat-card',
  imports: [MatIconModule],
  template: `
    <article class="stat" [class]="'stat--' + tone()">
      <div class="stat__icon"><mat-icon>{{ icon() }}</mat-icon></div>
      <div class="stat__body">
        <span class="stat__label">{{ label() }}</span>
        <span class="stat__value">{{ value() }}</span>
        @if (hint()) {
          <span class="stat__hint">{{ hint() }}</span>
        }
      </div>
    </article>
  `,
  styleUrl: './stat-card.scss',
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly icon = input.required<string>();
  readonly hint = input<string>('');
  readonly tone = input<'primary' | 'success' | 'warn' | 'neutral'>('primary');
}
