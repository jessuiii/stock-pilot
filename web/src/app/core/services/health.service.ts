import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../api/api.service';
import { ApiItem, HealthStatus } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly api = inject(ApiService);

  check(): Observable<ApiItem<HealthStatus>> {
    return this.api.get<ApiItem<HealthStatus>>('health');
  }
}
