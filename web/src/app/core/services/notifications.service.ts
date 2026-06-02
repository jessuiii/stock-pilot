import { Injectable, inject, signal } from '@angular/core';
import { HttpContext } from '@angular/common/http';
import { ApiService } from '../api/api.service';
import { ApiCollection, ApiItem } from '../models/api.models';
import { SKIP_LOADING } from '../http/loading.interceptor';

export interface AppNotification {
  id: string;
  read: boolean;
  type: string;
  title: string;
  message: string;
  link?: string;
  created_at: string | null;
}

/**
 * In-app notification state: unread badge count + the dropdown list. The count
 * is refreshed on a light poll (background, off the global loading bar).
 */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly api = inject(ApiService);

  readonly unreadCount = signal(0);
  readonly items = signal<AppNotification[]>([]);
  readonly loading = signal(false);

  private timer?: ReturnType<typeof setInterval>;

  /** Start polling the unread count (called once the user is authenticated). */
  startPolling(): void {
    this.refreshCount();
    this.timer ??= setInterval(() => this.refreshCount(), 60_000);
  }

  stopPolling(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.unreadCount.set(0);
    this.items.set([]);
  }

  refreshCount(): void {
    const context = new HttpContext().set(SKIP_LOADING, true);
    this.api
      .get<ApiItem<{ count: number }>>('notifications/unread-count', undefined, context)
      .subscribe({ next: (res) => this.unreadCount.set(res.data.count) });
  }

  load(): void {
    this.loading.set(true);
    this.api.get<ApiCollection<AppNotification>>('notifications', { perPage: 15 }).subscribe({
      next: (res) => {
        this.items.set(res.data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  markRead(id: string): void {
    this.api.post(`notifications/${id}/read`, {}).subscribe(() => {
      this.items.update((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
      this.unreadCount.update((c) => Math.max(0, c - 1));
    });
  }

  markAllRead(): void {
    this.api.post('notifications/read-all', {}).subscribe(() => {
      this.items.update((list) => list.map((n) => ({ ...n, read: true })));
      this.unreadCount.set(0);
    });
  }
}
