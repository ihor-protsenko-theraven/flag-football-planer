import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import {ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Params, Router, RouterModule} from '@angular/router';
import {BehaviorSubject, catchError, combineLatest, filter, map, of, switchMap} from 'rxjs';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {SafeHtml} from '@angular/platform-browser';

import {TrainingService} from '../../services/training/training.service';
import {ConfirmationService} from '../../services/confirmation.service';
import {DrillUiService} from '../../services/drill/drill-ui.service';
import {SkeletonCardComponent} from '../../components/skeleton-card/skeleton-card.component';
import {TrainingCalendarComponent} from '../../components/training-calendar/training-calendar.component';
import {BASE_SETS, baseSetIndex, BaseSet, isBaseTraining, isDay, todayKey, Training} from '../../models/training.model';
import {DRILL_LEVELS, DrillLevel} from '../../models/drill.model';
import {ToastService} from '../../services/toast.service';
import {APP_ROUTES} from '../../core/constants/routes';

@Component({
  selector: 'app-my-trainings',
  standalone: true,
  imports: [RouterModule, TranslateModule, FormsModule, SkeletonCardComponent, LoadErrorComponent, TrainingCalendarComponent],
  templateUrl: './my-trainings.component.html',
  styles: [`
    .line-clamp-2 {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyTrainingsComponent implements OnInit {
  protected readonly APP_ROUTES = APP_ROUTES;
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new BehaviorSubject<void>(undefined);
  readonly hasError = signal(false);
  private readonly trainingService = inject(TrainingService);
  private readonly translate = inject(TranslateService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly drillUi = inject(DrillUiService);
  private readonly toastService = inject(ToastService);

  private readonly router = inject(Router);
  private readonly queryParams = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly requestedTab = computed(() => this.queryParams()?.get('tab'));
  readonly baseSets = BASE_SETS;
  /** Chosen base set; undefined shows all of them. */
  readonly baseSet = computed<BaseSet | undefined>(() =>
    BASE_SETS.find(set => set.value === this.queryParams()?.get('set'))?.value);
  readonly isGuest = computed(() => !this.trainingService.viewer()?.uid);
  /** Undefined until the session is known. Guests have only the starter set. */
  readonly tab = computed<'mine' | 'base' | undefined>(() => {
    if (!this.trainingService.viewer()) return undefined;
    return this.isGuest() || this.requestedTab() === 'base' ? 'base' : 'mine';
  });
  readonly isCalendar = computed(() => this.tab() === 'mine' && this.queryParams()?.get('view') === 'calendar');
  readonly today = todayKey();
  readonly calendarDay = computed(() => {
    const day = this.queryParams()?.get('day');
    return isDay(day) ? day : this.today;
  });
  private readonly tab$ = toObservable(this.tab).pipe(filter(tab => tab !== undefined));

  readonly copyKey = computed(() => this.tab() === 'base' ? 'MY_TRAININGS.USE_AS_BASE' : 'COMMON.COPY');

  trainings = signal<Training[]>([]);
  isLoading = signal(true);
  searchQuery = signal('');
  selectedLevel = signal<DrillLevel | null>(null);

  levels = DRILL_LEVELS;
  readonly SKELETON_ITEMS = [1, 2, 3, 4, 5, 6];

  areFiltersActive = computed(() => {
    return this.searchQuery().trim() !== '' || this.selectedLevel() !== null;
  });

  filteredTrainings = computed(() => {
    let list = this.trainings();
    if (this.tab() === 'base') {
      // The sort is stable, so trainings keep their order inside a set.
      list = [...list].sort((a, b) => baseSetIndex(a) - baseSetIndex(b));
      const set = this.baseSet();
      if (set) list = list.filter(t => BASE_SETS[baseSetIndex(t)]?.value === set);
    }
    const query = this.searchQuery().toLowerCase().trim();
    const level = this.selectedLevel();

    if (query) {
      list = list.filter(t => t.name.toLowerCase().includes(query) || t.description?.toLowerCase().includes(query));
    }

    if (level) {
      list = list.filter(t => t.level === level);
    }

    return list;
  });

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedLevel.set(null);
  }

  ngOnInit(): void {
    combineLatest([this.tab$, this.reload$]).pipe(
      switchMap(([tab]) => {
        this.isLoading.set(true);
        this.hasError.set(false);
        return (tab === 'base' ? this.trainingService.baseTrainings$ : this.trainingService.getTrainings()).pipe(catchError(() => {
          this.hasError.set(true);
          return of([] as Training[]);
        }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(trainings => {
      this.trainings.set(trainings);
      this.isLoading.set(false);
    });
  }

  showDay(day: string): void {
    this.router.navigate([APP_ROUTES.TRAININGS], { queryParams: { view: 'calendar', day }, replaceUrl: true });
  }

  setLink(set?: BaseSet): Params { return set ? { tab: 'base', set } : { tab: 'base' }; }

  /** Which base set the card belongs to, for its caption. */
  setLabel(training: Training): string | undefined { return BASE_SETS[baseSetIndex(training)]?.translationKey; }

  canManage(training: Training): boolean { return this.trainingService.canManage(training); }

  loadTrainings(): void { this.reload$.next(); }

  deleteTraining(event: Event, training: Training): void {
    event.stopPropagation();
    const message = this.translate.instant(
      isBaseTraining(training) ? 'MY_TRAININGS.CONFIRM_DELETE_BASE' : 'MY_TRAININGS.CONFIRM_DELETE', {name: training.name});
    this.confirmationService.confirm({
      title: this.translate.instant('CONFIRMATION.TITLE'),
      message: message,
      confirmText: this.translate.instant('COMMON.DELETE'),
      cancelText: this.translate.instant('COMMON.CANCEL')
    }).pipe(
      filter(Boolean),
      switchMap(() => this.trainingService.deleteTraining(training.id)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => this.toastService.success(this.translate.instant('EDITOR.COMMON.MESSAGES.DELETE_SUCCESS')),
      error: () => this.toastService.error(this.translate.instant('MY_TRAININGS.DELETE_FAILED'))
    });
  }

  formatScheduledDateTime(training: Training): string {
    if (!training.scheduledDate) {
      return this.translate.instant('MY_TRAININGS.NO_SCHEDULE');
    }

    try {
      // Handle different date formats (Date object, Firestore Timestamp, string)
      const dateObj = training.scheduledDate instanceof Date
        ? training.scheduledDate
        : new Date(training.scheduledDate as any);

      // Validate the date
      if (isNaN(dateObj.getTime())) {
        return this.translate.instant('MY_TRAININGS.NO_SCHEDULE');
      }

      const lang = this.translate.getCurrentLang() === 'uk' ? 'uk-UA' : 'en-US';
      const dateStr = new Intl.DateTimeFormat(lang, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC'  // The form date is saved as UTC midnight
      }).format(dateObj);

      return training.scheduledTime
        ? `${dateStr}, ${training.scheduledTime}`
        : dateStr;
    } catch (error) {
      console.error('Error formatting scheduled date:', error);
      return this.translate.instant('MY_TRAININGS.NO_SCHEDULE');
    }
  }

  getLevelBadgeClass(level?: DrillLevel): string {
    return 'flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ' + this.drillUi.getLevelStyle(level);
  }

  getLevelIcon(level?: DrillLevel): SafeHtml {
    return this.drillUi.getLevelIcon(level);
  }
}
