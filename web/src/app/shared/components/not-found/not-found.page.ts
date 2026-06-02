import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, MatButtonModule, MatIconModule],
  template: `
    <div class="nf">
      <mat-icon class="nf__icon">explore_off</mat-icon>
      <h1>Page not found</h1>
      <p>The page you’re looking for doesn’t exist or was moved.</p>
      <a mat-flat-button routerLink="/dashboard">
        <mat-icon>arrow_back</mat-icon>
        Back to dashboard
      </a>
    </div>
  `,
  styles: [
    `
      .nf {
        height: 70vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 8px;
      }
      .nf__icon {
        width: 56px;
        height: 56px;
        font-size: 56px;
        color: var(--mat-sys-on-surface-variant);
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
export class NotFoundPage {}
