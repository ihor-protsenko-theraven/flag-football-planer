import { Component, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-load-error',
  imports: [TranslateModule],
  template: `
    <div role="alert" class="my-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
      <p>{{ 'COMMON.LOAD_ERROR' | translate }}</p>
      <button type="button" (click)="retry.emit()" class="mt-3 rounded-lg border border-current px-4 py-2 font-bold">
        {{ 'COMMON.RETRY' | translate }}
      </button>
    </div>
  `
})
export class LoadErrorComponent {
  readonly retry = output<void>();
}
