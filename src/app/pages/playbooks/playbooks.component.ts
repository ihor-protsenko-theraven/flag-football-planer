import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, catchError, combineLatest, filter, map, of, startWith, switchMap } from 'rxjs';

import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { SkeletonCardComponent } from '../../components/skeleton-card/skeleton-card.component';
import { APP_ROUTES } from '../../core/constants/routes';
import { LoadState } from '../../core/models/load-state';
import { BASE_SETS, baseSetIndex, isBasePlan } from '../../models/plan.model';
import { Playbook, PLAYBOOK_GROUPS } from '../../models/playbook.model';
import { ConfirmationService } from '../../services/confirmation.service';
import { PlaybookService } from '../../services/playbook/playbook.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-playbooks',
  imports: [RouterModule, TranslateModule, LoadErrorComponent, SkeletonCardComponent],
  templateUrl: './playbooks.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlaybooksComponent {
  protected readonly APP_ROUTES = APP_ROUTES;
  private readonly service = inject(PlaybookService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly isGuest = computed(() => !this.service.viewer()?.uid);
  /** Undefined until the session is known. Guests have only the starter set. */
  readonly tab = computed<'mine' | 'base' | undefined>(() => {
    if (!this.service.viewer()) return undefined;
    return this.isGuest() || this.queryParams()?.get('tab') === 'base' ? 'base' : 'mine';
  });

  private readonly reload$ = new BehaviorSubject<void>(undefined);
  readonly state = signal<LoadState<Playbook[]>>({ status: 'loading', data: [] });
  /** Base playbooks go from the simplest set to the hardest. */
  readonly playbooks = computed(() => this.tab() === 'base'
    ? [...this.state().data].sort((a, b) => baseSetIndex(a) - baseSetIndex(b))
    : this.state().data);

  constructor() {
    combineLatest([toObservable(this.tab).pipe(filter(tab => !!tab)), this.reload$]).pipe(
      switchMap(([tab]) => (tab === 'base' ? this.service.base$ : this.service.own$).pipe(
        map((data): LoadState<Playbook[]> => ({ status: 'ready', data })),
        startWith<LoadState<Playbook[]>>({ status: 'loading', data: [] }),
        catchError(() => of<LoadState<Playbook[]>>({ status: 'error', data: [] }))
      )),
      takeUntilDestroyed()
    ).subscribe(state => this.state.set(state));
  }

  retry(): void { this.reload$.next(); }

  setLabel(playbook: Playbook): string | undefined { return BASE_SETS[baseSetIndex(playbook)]?.translationKey; }

  groupCounts(playbook: Playbook) {
    return PLAYBOOK_GROUPS
      .map(group => ({ ...group, count: playbook.plays.filter(play => play.group === group.value).length }))
      .filter(group => group.count);
  }

  canManage(playbook: Playbook): boolean { return this.service.canManage(playbook); }

  delete(playbook: Playbook): void {
    this.confirmation.confirm({
      title: this.translate.instant('CONFIRMATION.TITLE'),
      message: this.translate.instant(
        isBasePlan(playbook) ? 'PLAYBOOKS.CONFIRM_DELETE_BASE' : 'PLAYBOOKS.CONFIRM_DELETE', { name: playbook.name }),
      confirmText: this.translate.instant('COMMON.DELETE'),
      cancelText: this.translate.instant('COMMON.CANCEL'),
      isDestructive: true
    }).pipe(
      filter(Boolean),
      switchMap(() => this.service.delete(playbook.id)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => this.toast.success(this.translate.instant('EDITOR.COMMON.MESSAGES.DELETE_SUCCESS')),
      error: () => this.toast.error(this.translate.instant('PLAYBOOKS.DELETE_FAILED'))
    });
  }
}
