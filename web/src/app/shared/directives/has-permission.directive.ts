import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { AuthStore } from '../../core/auth/auth.store';

/**
 * Structural directive that renders its content only if the current user holds
 * the given permission (Super Admin always passes). Reacts to session changes
 * via an effect, so logging in/out updates the UI without a reload.
 *
 *   <button *appHasPermission="'products:create'">New product</button>
 */
@Directive({
  selector: '[appHasPermission]',
})
export class HasPermissionDirective {
  private readonly tpl = inject(TemplateRef<unknown>);
  private readonly vcr = inject(ViewContainerRef);
  private readonly store = inject(AuthStore);

  readonly appHasPermission = input.required<string>();

  private rendered = false;

  constructor() {
    effect(() => {
      // Touch the user signal so the effect re-runs on session changes.
      this.store.user();
      const allowed = this.store.hasPermission(this.appHasPermission());

      if (allowed && !this.rendered) {
        this.vcr.createEmbeddedView(this.tpl);
        this.rendered = true;
      } else if (!allowed && this.rendered) {
        this.vcr.clear();
        this.rendered = false;
      }
    });
  }
}
