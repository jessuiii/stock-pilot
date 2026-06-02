import {
  Component,
  ElementRef,
  effect,
  input,
  viewChild,
  OnDestroy,
} from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';

Chart.register(...registerables);

/**
 * Thin wrapper around Chart.js. Takes a full ChartConfiguration as input and
 * (re)renders on change. Keeps Chart.js out of feature components — they just
 * supply data + options.
 */
@Component({
  selector: 'app-chart',
  template: `<div class="chart-host"><canvas #canvas></canvas></div>`,
  styles: [
    `
      .chart-host {
        position: relative;
        height: 100%;
        width: 100%;
      }
    `,
  ],
})
export class ChartComponent implements OnDestroy {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  readonly config = input.required<ChartConfiguration>();

  private chart?: Chart;

  constructor() {
    effect(() => {
      const config = this.config();
      const el = this.canvas().nativeElement;
      this.chart?.destroy();
      this.chart = new Chart(el, config);
    });
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }
}
