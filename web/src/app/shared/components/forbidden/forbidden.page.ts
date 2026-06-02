import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  template: `
    <div class="fb">
      <mat-icon class="fb__icon">lock</mat-icon>
      <h1>Access denied</h1>
      <p>You don’t have permission to view this page.</p>
      <a mat-flat-button routerLink="/dashboard">
        <mat-icon>arrow_back</mat-icon>
        Back to dashboard
      </a>
    </div>
  `,
  styles: [
    `
      .fb {
        height: 70vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 8px;
      }
      .fb__icon {
        width: 56px;
        height: 56px;
        font-size: 56px;
        color: var(--mat-sys-error);
      }
      h1 {
        margin: 8px 0 0;
        font-size: 1.4rem;
      }
      p {
        margin: 0 0 12px;
        color: var(--mat-sys-on-surface-variant);
      }
    `,
  ],
})
export class ForbiddenPage {}
