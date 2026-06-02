import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { PageHeaderComponent } from '../page-header/page-header';

/**
 * In-shell placeholder for feature areas that ship in a later milestone. Keeps
 * navigation feeling complete (instead of a jarring 404) while the real screens
 * are built. Title/icon/milestone are bound from route `data`.
 */
@Component({
  selector: 'app-coming-soon',
  imports: [MatIconModule, PageHeaderComponent],
  template: `
    <app-page-header [title]="title()" [subtitle]="subtitle()" />
    <div class="soon">
      <div class="soon__icon"><mat-icon>{{ icon() }}</mat-icon></div>
      <h2>Coming in {{ milestone() }}</h2>
      <p>This module is part of the phased rollout and is being built next.</p>
      <span class="soon__badge">Under construction</span>
    </div>
  `,
  styles: [
    `
      .soon {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 8px;
        min-height: 52vh;
        border: 1px dashed var(--mat-sys-outline-variant);
        border-radius: 16px;
        background: var(--mat-sys-surface);
        padding: 40px;
      }
      .soon__icon {
        display: grid;
        place-items: center;
        width: 64px;
        height: 64px;
        border-radius: 16px;
        margin-bottom: 6px;
        background: color-mix(in srgb, var(--mat-sys-primary) 12%, transparent);
        color: var(--mat-sys-primary);
      }
      .soon__icon mat-icon {
        width: 32px;
        height: 32px;
        font-size: 32px;
      }
      h2 {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 700;
      }
      p {
        margin: 0;
        color: var(--mat-sys-on-surface-variant);
        max-width: 380px;
      }
      .soon__badge {
        margin-top: 10px;
        padding: 4px 12px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 600;
        letter-spacing: 0.4px;
        text-transform: uppercase;
        background: var(--mat-sys-secondary-container);
        color: var(--mat-sys-on-secondary-container);
      }
    `,
  ],
})
export class ComingSoonPage {
  readonly title = input('Coming soon');
  readonly subtitle = input('');
  readonly icon = input('construction');
  readonly milestone = input('a later milestone');
}
