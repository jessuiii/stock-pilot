import { Injectable, computed, signal } from '@angular/core';

/**
 * Tracks the number of in-flight HTTP requests so the shell can show a global
 * progress bar. Uses a counter (not a boolean) so concurrent requests don't
 * prematurely hide the indicator.
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly _inFlight = signal(0);

  readonly isLoading = computed(() => this._inFlight() > 0);

  start(): void {
    this._inFlight.update((n) => n + 1);
  }

  stop(): void {
    this._inFlight.update((n) => Math.max(0, n - 1));
  }
}
