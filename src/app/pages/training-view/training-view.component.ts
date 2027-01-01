import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BehaviorSubject, combineLatest, catchError, of, switchMap } from 'rxjs';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { ToastService } from '../../services/toast.service';
import { Component, inject, DestroyRef, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { SafeHtml } from '@angular/platform-browser';

import { TrainingService } from '../../services/training/training.service';
import { DrillService } from '../../services/drill/drill.service';
import { PdfExportService } from '../../services/pdf-export.service';
import { DrillUiService } from '../../services/drill/drill-ui.service';
import { isBaseTraining, Training } from '../../models/training.model';
import { Drill, DrillCategory, DrillLevel } from '../../models/drill.model';
import { APP_ROUTES } from '../../core/constants/routes';
import { PageTitleStrategy } from '../../core/page-title.strategy';

@Component({
  selector: 'app-training-view',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule, LoadErrorComponent],
  templateUrl: './training-view.component.html',
  styles: [`
    .stat-card {
      @apply p-6 rounded-[2rem] border flex flex-col justify-center transition-all hover:scale-[1.02];
    }

    .stat-label {
      @apply text-xs font-black uppercase tracking-wider mb-2;
    }

    .stat-value {
      @apply text-3xl font-black flex items-baseline gap-2;
    }

    .stat-unit {
      @apply text-sm font-bold opacity-60;
    }

    @keyframes fade-in {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .animate-fade-in {
      animation: fade-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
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
      animation: slide-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
  `]
})
export class TrainingViewComponent implements OnInit {
  protected readonly APP_ROUTES = APP_ROUTES;
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);
  private readonly reload$ = new BehaviorSubject<void>(undefined);
  readonly hasError = signal(false);
  readonly isExporting = signal(false);
  readonly catalogState = inject(DrillService).state;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly pageTitle = inject(PageTitleStrategy);
  private readonly trainingService = inject(TrainingService);
  private readonly drillService = inject(DrillService);
  private readonly pdfExportService = inject(PdfExportService);
  private readonly translate = inject(TranslateService);
  private readonly drillUi = inject(DrillUiService);

  training = signal<Training | null>(null);
  drillsMap = signal<Map<string, Drill>>(new Map());

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.reload$]).pipe(
      switchMap(([params]) => {
        this.hasError.set(false);
        this.training.set(null);
        return this.trainingService.getTrainingById(params.get('id') || '').pipe(
          catchError(() => { this.hasError.set(true); return of(undefined); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(training => {
      if (training) {
        this.training.set(training);
        this.pageTitle.setName(() => training.name);
      }
      else if (this.hasError()) return;
      // A guest may have followed a link to their own training
      else if (!this.trainingService.viewer()?.uid) {
        this.router.navigate([APP_ROUTES.LOGIN], { queryParams: { returnUrl: this.router.url } });
      }
      else this.router.navigate([APP_ROUTES.TRAININGS]);
    });
    this.drillService.getDrills().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(drills => {
      this.drillsMap.set(new Map(drills.map(drill => [drill.id, drill])));
    });
  }

  isBase(training: Training): boolean { return isBaseTraining(training); }

  canManage(training: Training): boolean { return this.trainingService.canManage(training); }

  retry(): void { this.reload$.next(); this.drillService.retry(); }

  getDrill(drillId?: string): Drill | undefined {
    if (!drillId) return undefined;
    return this.drillsMap().get(drillId);
  }

  getSortedDrills(trainingData: Training) {
    return [...trainingData.drills].sort((a, b) => a.order - b.order);
  }

  getAverageDuration(trainingData: Training): number {
    if (trainingData.drills.length === 0) return 0;
    return Math.round(trainingData.totalDuration / trainingData.drills.length);
  }

  async exportToPDF(): Promise<void> {
    const trainingData = this.training();
    if (!trainingData || this.isExporting()) return;
    if (this.catalogState().status !== 'ready' || trainingData.drills.some(d => !this.getDrill(d.drillId))) {
      this.toast.error(this.translate.instant('TRAINING_VIEW.EXPORT_FAILED'));
      return;
    }

    const drills = trainingData.drills
      .map(td => this.getDrill(td.drillId))
      .filter((d): d is Drill => d !== undefined);

    this.isExporting.set(true);
    try {
      await this.pdfExportService.exportTrainingToPDF(trainingData, drills);
    } catch {
      this.toast.error(this.translate.instant('TRAINING_VIEW.EXPORT_FAILED'));
    } finally {
      this.isExporting.set(false);
    }
  }

  formatDate(date: Date | string): string {
    if (!date) return '';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    const lang = this.translate.currentLang === 'uk' ? 'uk-UA' : 'en-US';
    return new Intl.DateTimeFormat(lang, {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(dateObj);
  }

  getCategoryBadgeStyles(category?: DrillCategory): string {
    return 'flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ' + this.drillUi.getCategoryStyle(category);
  }

  getLevelBadgeStyles(level?: DrillLevel): string {
    return 'flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ' + this.drillUi.getLevelStyle(level);
  }

  getCategoryIcon(category?: DrillCategory): SafeHtml {
    return this.drillUi.getCategoryIcon(category);
  }

  getLevelIcon(level?: DrillLevel): SafeHtml {
    return this.drillUi.getLevelIcon(level);
  }
}
