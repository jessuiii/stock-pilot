import { Injectable, computed, signal } from '@angular/core';

/**
 * Holds the Sanctum access token **in memory only** (never localStorage) to
 * limit the XSS blast radius. The token is re-obtained on reload via a silent
 * refresh against the httpOnly refresh cookie (wired in M1).
 */
@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly _token = signal<string | null>(null);

  readonly isAuthenticated = computed(() => this._token() !== null);

  get token(): string | null {
    return this._token();
  }

  set(token: string): void {
    this._token.set(token);
  }

  clear(): void {
    this._token.set(null);
  }
}
