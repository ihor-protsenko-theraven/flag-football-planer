import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, catchError, combineLatest, of, switchMap } from 'rxjs';

import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { APP_ROUTES } from '../../core/constants/routes';
import { PageTitleStrategy } from '../../core/page-title.strategy';
import { resolveImageUrl } from '../../core/utils/image-url';
import { isBasePlan } from '../../models/plan.model';
import { Playbook, toSections } from '../../models/playbook.model';
import { Play } from '../../models/plays.model';
import { PlaybookPdfKind, PlaybookPdfService } from '../../services/playbook/playbook-pdf.service';
import { PlaybookService } from '../../services/playbook/playbook.service';
import { PlaysService } from '../../services/plays/plays.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-playbook-view',
  imports: [RouterModule, TranslateModule, LoadErrorComponent],
  templateUrl: './playbook-view.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlaybookViewComponent implements OnInit {
  protected readonly APP_ROUTES = APP_ROUTES;
  private readonly service = inject(PlaybookService);
  private readonly playsService = inject(PlaysService);
  private readonly pdf = inject(PlaybookPdfService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly pageTitle = inject(PageTitleStrategy);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new BehaviorSubject<void>(undefined);

  readonly playbook = signal<Playbook | null>(null);
  readonly hasError = signal(false);
  readonly exporting = signal<PlaybookPdfKind | null>(null);
  readonly catalogState = this.playsService.state;
  readonly isCatalogLoaded = computed(() => this.catalogState().status === 'ready');

  private readonly allSections = computed(() => toSections(
    this.playbook()?.plays ?? [], new Map(this.playsService.plays().map(play => [play.id, play]))));
  readonly sections = computed(() => this.allSections().filter(section => section.plays.length));
  readonly canExport = computed(() => this.isCatalogLoaded() && !this.exporting() &&
    this.sections().some(section => section.plays.some(({ play }) => play)));

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.reload$]).pipe(
      switchMap(([params]) => {
        this.hasError.set(false);
        this.playbook.set(null);
        return this.service.getById(params.get('id') ?? '').pipe(
          catchError(() => { this.hasError.set(true); return of(undefined); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(playbook => {
      if (playbook) {
        this.playbook.set(playbook);
        this.pageTitle.setName(() => playbook.name);
      }
      else if (this.hasError()) return;
      // A guest may have followed a link to their own playbook
      else if (!this.service.viewer()?.uid) {
        this.router.navigate([APP_ROUTES.LOGIN], { queryParams: { returnUrl: this.router.url } });
      }
      else this.router.navigate([APP_ROUTES.PLAYBOOKS]);
    });
  }

  retry(): void { this.reload$.next(); this.playsService.retry(); }

  isBase(playbook: Playbook): boolean { return isBasePlan(playbook); }

  canManage(playbook: Playbook): boolean { return this.service.canManage(playbook); }

  imageUrl(play: Play): string { return resolveImageUrl(play.imageUrl, 'assets/images/logo.png'); }

  async exportPdf(kind: PlaybookPdfKind): Promise<void> {
    const playbook = this.playbook();
    if (!playbook || !this.canExport()) return;
    this.exporting.set(kind);
    try {
      const { withoutDiagram } = await this.pdf.export(playbook, this.sections(), kind);
      if (withoutDiagram.length) {
        this.toast.info(this.translate.instant('PLAYBOOKS.WITHOUT_DIAGRAM', { names: withoutDiagram.join(', ') }), 8000);
      }
    } catch (error) {
      console.error('Error exporting playbook:', error);
      this.toast.error(this.translate.instant('PLAYBOOKS.EXPORT_FAILED'));
    } finally {
      this.exporting.set(null);
    }
  }
}
