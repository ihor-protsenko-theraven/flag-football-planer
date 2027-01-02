import { Component, computed, DestroyRef, inject, OnInit, signal, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { filter, finalize, map, of, switchMap, take, TimeoutError } from 'rxjs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { SafeHtml } from '@angular/platform-browser';

import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { DrillService } from '../../services/drill/drill.service';
import { TrainingService } from '../../services/training/training.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { DrillUiService } from '../../services/drill/drill-ui.service';
import { DraftSlot, toDraftContent, TrainingBuilderService } from '../../services/training/training-builder.service';
import { ToastService } from '../../services/toast.service';
import { APP_ROUTES } from '../../core/constants/routes';

import { BuilderDrill, isDay, Training, TrainingInput } from '../../models/training.model';
import { Drill, DRILL_CATEGORIES, DRILL_LEVELS, DrillCategory, DrillLevel } from '../../models/drill.model';

@Component({
  selector: 'app-training-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, DragDropModule, TranslateModule, LoadErrorComponent],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './training-builder.component.html',
  styles: [`
    .cdk-drag-preview {
      box-sizing: border-box;
      border-radius: 0.75rem;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
      background-color: white;
      padding: 1rem;
      border: 1px solid #22c55e;
      opacity: 0.95;
      z-index: 9999 !important;
      max-width: 800px;
      transform: scale(1.02);
      cursor: grabbing;
    }

    .custom-placeholder {
      background: #f0fdf4;
      border: 2px dashed #86efac;
      border-radius: 0.75rem;
      min-height: 120px;
      margin-bottom: 0.75rem;
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }

    .cdk-drag-animating {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }

    .cdk-drop-list-dragging .cdk-drag:not(.cdk-drag-placeholder) {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }

    @keyframes slide-up {
      from {
        transform: translateY(100%);
        opacity: 0;
      }
      to {
        transform: translateY(0);
        opacity: 1;
      }
    }

    .animate-slide-up {
      animation: slide-up 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TrainingBuilderComponent implements OnInit {
  protected readonly APP_ROUTES = APP_ROUTES;
  private readonly drillService = inject(DrillService);
  private readonly trainingService = inject(TrainingService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly drillUi = inject(DrillUiService);
  private readonly trainingBuilder = inject(TrainingBuilderService);
  private readonly toastService = inject(ToastService);

  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private isDestroyed = false;

  readonly mode: 'new' | 'edit' | 'copy' = this.route.snapshot.data['mode'] ?? 'new';
  private readonly sourceId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly titleKey = {
    new: 'TRAINING_BUILDER.TITLE',
    edit: 'TRAINING_BUILDER.EDIT_TITLE',
    copy: 'TRAINING_BUILDER.COPY_TITLE'
  }[this.mode];

  private readonly isDraftReady$ = toObservable(this.trainingBuilder.isReady);

  readonly isSaving = signal(false);
  readonly loadState = signal<'loading' | 'ready' | 'missing' | 'error'>(this.mode === 'new' ? 'ready' : 'loading');

  readonly catalogState = this.drillService.state;
  retryCatalog(): void { this.drillService.retry(); }

  readonly categories = DRILL_CATEGORIES;
  readonly levels = DRILL_LEVELS;

  /** Phones show either the list of drills or the plan; wide screens show both. */
  readonly phonePanes = ['drills', 'plan'] as const;
  readonly phonePane = signal<'drills' | 'plan'>(this.mode === 'new' ? 'drills' : 'plan');

  searchQuery = signal<string>('');
  selectedCategory = signal<DrillCategory | undefined>(undefined);
  selectedLevel = signal<DrillLevel | undefined>(undefined);

  // The draft lives in the service, which keeps it across page refreshes
  trainingName = this.trainingBuilder.name;
  trainingDescription = this.trainingBuilder.description;
  trainingLevel = this.trainingBuilder.level;
  scheduledDate = this.trainingBuilder.scheduledDate;  // ISO date string for input[type="date"]
  scheduledTime = this.trainingBuilder.scheduledTime;  // Time string for input[type="time"]
  draftStatus = this.trainingBuilder.draftStatus;

  areFiltersActive = computed(() => {
    return this.searchQuery().trim() !== '' ||
      this.selectedCategory() !== undefined ||
      this.selectedLevel() !== undefined;
  });

  availableDrills = computed(() => {
    return this.drillService.filterAndSearchDrills(
      this.searchQuery(),
      this.selectedCategory(),
      this.selectedLevel()
    );
  });

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedCategory.set(undefined);
    this.selectedLevel.set(undefined);
  }

  // Use training builder service for state management
  trainingDrills = this.trainingBuilder.trainingDrills;
  totalDuration = this.trainingBuilder.totalDuration;

  // A restored or saved plan holds only drill ids, so names come from the catalog
  private readonly catalogById = computed(() => new Map(this.drillService.drills().map(drill => [drill.id, drill])));
  planItems = computed(() => this.trainingDrills().map(item => ({
    ...item,
    drill: this.catalogById().get(item.drillId) ?? item.drill
  })));
  isCatalogLoaded = computed(() => this.catalogState().status === 'ready');

  ngOnInit(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
      if (this.mode !== 'new') this.trainingBuilder.close(`${this.mode}:${this.sourceId}` as DraftSlot);
    });
    this.loadSource();
  }

  addDrillToTraining(drill: Drill): void {
    if (!this.trainingBuilder.addDrill(drill)) {
      this.toastService.error(this.translate.instant('DRILL_DETAIL.DRILL_ALREADY_EXISTS'));
    }
  }

  onDurationChange(index: number, newDuration: number): void {
    this.trainingBuilder.updateDrillDuration(index, newDuration);
  }

  /** An empty or invalid duration is not accepted, so show again the one that will be saved. */
  restoreDuration(event: Event, duration: number): void {
    (event.target as HTMLInputElement).value = String(duration);
  }

  onNotesChange(index: number, notes: string): void {
    this.trainingBuilder.updateDrillNotes(index, notes);
  }

  removeDrill(index: number): void {
    this.trainingBuilder.removeDrill(index);
  }

  moveDrill(index: number, step: 1 | -1): void {
    this.trainingBuilder.reorderDrills(index, index + step);
  }

  clearAllDrills(): void {
    this.confirmationService.confirm({
      title: this.translate.instant('CONFIRMATION.TITLE'),
      message: this.translate.instant('TRAINING_BUILDER.CONFIRM_CLEAR'),
      confirmText: this.translate.instant('COMMON.CLEAR_ALL'),
      cancelText: this.translate.instant('COMMON.CANCEL')
    }).pipe(
      filter(confirmed => confirmed),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      this.trainingBuilder.clearAllDrills();
    });
  }

  onDragStarted(): void {
    // Haptic feedback for mobile devices
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(50);
    }
  }

  onDrop(event: CdkDragDrop<BuilderDrill[]>): void {
    if (event.previousContainer === event.container) {
      // Reordering within the plan
      if (event.previousIndex === event.currentIndex) return;
      this.trainingBuilder.reorderDrills(event.previousIndex, event.currentIndex);
    }
  }

  canSave(): boolean {
    return this.loadState() === 'ready' && !this.isSaving() &&
      this.trainingName().trim().length > 0 && this.trainingDrills().length > 0;
  }

  saveTraining(): void {
    if (this.isSaving()) return;
    if (!this.canSave()) {
      this.toastService.error(this.translate.instant('TRAINING_BUILDER.SAVE_ERROR'));
      this.phonePane.set('plan');  // The name and the list of drills are there
      return;
    }

    const training: TrainingInput = {
      name: this.trainingName(),
      description: this.trainingDescription() || null,
      level: this.trainingLevel(),
      scheduledDate: this.scheduledDate() ? new Date(this.scheduledDate()) : null,
      scheduledTime: this.scheduledTime() || null,
      drills: this.trainingDrills().map(({ instanceId, drill, ...rest }) => rest),  // Exclude UI-only fields
      totalDuration: this.totalDuration()
    };
    const slot = this.trainingBuilder.slot();
    const snapshot = this.trainingBuilder.snapshot();
    const save$ = this.mode === 'edit'
      ? this.trainingService.updateTraining(this.sourceId, training)
      : this.trainingService.createTraining(
        training,
        this.trainingBuilder.ensureIdentity(() => this.trainingService.newIdentity())
      );

    this.isSaving.set(true);
    // Not tied to the component: the coach has to learn the outcome even after leaving the page
    save$.pipe(
      finalize(() => this.isSaving.set(false))
    ).subscribe({
      next: () => {
        this.toastService.success(this.translate.instant('TRAINING_BUILDER.SAVE_SUCCESS'));
        const isDraftDone = this.trainingBuilder.markSaved(slot, snapshot);
        if (isDraftDone && !this.isDestroyed) this.leave();
      },
      error: error => {
        console.error('Error saving training:', error);
        const key = error instanceof TimeoutError ? 'SAVE_TIMEOUT' : 'SAVE_FAILED';
        this.toastService.error(this.translate.instant(`TRAINING_BUILDER.${key}`), 8000);
      }
    });
  }

  resetBuilder(): void {
    if (this.mode !== 'new' && !this.trainingBuilder.isDirty()) {
      this.leave();
      return;
    }
    this.confirmationService.confirm({
      title: this.translate.instant('CONFIRMATION.TITLE'),
      message: this.translate.instant('TRAINING_BUILDER.CONFIRM_RESET'),
      confirmText: this.translate.instant('TRAINING_BUILDER.RESET'),
      cancelText: this.translate.instant('COMMON.CANCEL')
    }).pipe(
      filter(confirmed => confirmed),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      this.trainingBuilder.discard();
      this.clearFilters();
      if (this.mode !== 'new') this.leave();
    });
  }

  /** Loads the training to edit or copy. The builder page itself has nothing to load. */
  loadSource(): void {
    if (this.mode === 'new') {
      this.trainingBuilder.open('new');
      this.applyRequestedDay();
      return;
    }
    this.loadState.set('loading');
    this.trainingService.loadTraining(this.sourceId).pipe(
      switchMap(training => {
        if (!training) return of(undefined);
        if (this.mode === 'edit') {
          return this.trainingService.checkCanManage(training).pipe(map(allowed => allowed ? training : undefined));
        }
        // get() waits for the translation file, which may still be loading after a refresh
        return this.translate.get('TRAINING_BUILDER.COPY_NAME', { name: training.name }).pipe(
          take(1),
          map((name: string): Training => ({ ...training, name, scheduledDate: null, scheduledTime: null }))
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: training => {
        if (!training) {
          this.loadState.set('missing');
          return;
        }
        this.trainingBuilder.open(`${this.mode}:${this.sourceId}` as DraftSlot, toDraftContent(training));
        this.loadState.set('ready');
      },
      error: error => {
        console.error('Error loading training:', error);
        // Access rules answer the same for a deleted training and for someone else's; retrying cannot help
        this.loadState.set(error?.code === 'permission-denied' ? 'missing' : 'error');
      }
    });
  }

  /** The calendar opens this page for a chosen day. */
  private applyRequestedDay(): void {
    const day = this.route.snapshot.queryParamMap.get('date');
    if (!isDay(day)) return;
    this.isDraftReady$.pipe(filter(Boolean), take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.scheduledDate.set(day);
      // Otherwise a refresh would undo a date that the coach has changed since
      this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    });
  }

  private leave(): void {
    this.router.navigate([
      this.mode === 'edit' ? this.APP_ROUTES.TRAINING_DETAIL(this.sourceId) : this.APP_ROUTES.TRAININGS
    ]);
  }

  getCategoryStyle(category: DrillCategory | undefined): string {
    return this.drillUi.getCategoryStyle(category);
  }

  getLevelStyle(level: DrillLevel | undefined): string {
    return this.drillUi.getLevelStyle(level);
  }

  getCategoryIcon(category: DrillCategory | undefined): SafeHtml {
    return this.drillUi.getCategoryIcon(category);
  }

  getLevelIcon(level: DrillLevel | undefined): SafeHtml {
    return this.drillUi.getLevelIcon(level);
  }
}
