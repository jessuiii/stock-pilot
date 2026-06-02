import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { ApiCollection, ApiItem, ListQuery } from '../../core/models/api.models';
import { AuditFilterOptions, AuditLog } from '../../core/models/admin.models';

@Injectable({ providedIn: 'root' })
export class AuditApi {
  private readonly api = inject(ApiService);

  list(query?: ListQuery): Observable<ApiCollection<AuditLog>> {
    return this.api.get<ApiCollection<AuditLog>>('audit-logs', query);
  }

  filters(): Observable<ApiItem<AuditFilterOptions>> {
    return this.api.get<ApiItem<AuditFilterOptions>>('audit-logs/filters');
  }
}
