import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { DatePipe } from '@angular/common';
import { LoadingService } from '../../core/services/loading.service';
import { AuthStore } from '../../core/auth/auth.store';
import { NotificationsService, AppNotification } from '../../core/services/notifications.service';
import { NAV_GROUPS, NavItem } from './nav.config';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatBadgeModule,
    MatProgressBarModule,
    MatTooltipModule,
    DatePipe,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class ShellComponent {
  protected readonly loading = inject(LoadingService);
  private readonly auth = inject(AuthStore);
  protected readonly notifications = inject(NotificationsService);
  protected readonly navGroups = NAV_GROUPS;
  protected readonly theme = signal<'light' | 'dark'>('light');

  protected readonly user = this.auth.user;
  protected readonly unreadCount = this.notifications.unreadCount;

  constructor() {
    this.notifications.startPolling();
  }

  onBellOpened(): void {
    this.notifications.load();
  }

  openNotification(n: AppNotification): void {
    if (!n.read) {
      this.notifications.markRead(n.id);
    }
  }

  toggleTheme(): void {
    const next = this.theme() === 'light' ? 'dark' : 'light';
    this.theme.set(next);
    document.documentElement.style.colorScheme = next;
    document.body.classList.toggle('dark-theme', next === 'dark');
  }

  logout(): void {
    this.notifications.stopPolling();
    this.auth.logout();
  }

  /** Show a nav item if it needs no permission or the user holds it. */
  canSee(item: NavItem): boolean {
    return !item.permission || this.auth.hasPermission(item.permission);
  }

  /** Hide an entire group when none of its items are visible. */
  groupVisible(items: NavItem[]): boolean {
    return items.some((item) => this.canSee(item));
  }

  get initials(): string {
    const name = this.user()?.name ?? '';
    return (
      name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || '?'
    );
  }
}
