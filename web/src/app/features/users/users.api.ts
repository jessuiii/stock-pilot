import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CrudApi } from '../../core/api/crud.api';
import { ApiItem } from '../../core/models/api.models';
import { AdminUser, Role, UserInput } from '../../core/models/admin.models';

@Injectable({ providedIn: 'root' })
export class UsersApi extends CrudApi<AdminUser, UserInput, UserInput> {
  protected readonly resource = 'users';

  /** Assignable roles for the user form (lookups/roles). */
  roles(): Observable<ApiItem<Role[]>> {
    return this.api.get<ApiItem<Role[]>>('lookups/roles');
  }
}
