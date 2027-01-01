import { Component, computed, effect, inject, input, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, catchError, combineLatest, of, Subject, switchMap, takeUntil } from 'rxjs';

import { FirestorePlays } from '../../models/plays.model';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { VideoPlayerModalComponent } from '../../components/video-player-modal/video-player-modal.component';
import { PlaysService } from '../../services/plays/plays.service';
import { PlaysUiService } from '../../services/plays/plays-ui.service';
import { DrillCardComponent } from '../../components/drill-card/drill-card.component';
import { DrillService } from '../../services/drill/drill.service';
import { PlaybookBuilderService } from '../../services/playbook/playbook-builder.service';
import { ToastService } from '../../services/toast.service';
import { LocalizedPlayPipe } from '../../core/pipes/localized-play.pipe';
import { resolveImageUrl } from '../../core/utils/image-url';
import { APP_ROUTES } from '../../core/constants/routes';
import { localizedName, PageTitleStrategy } from '../../core/page-title.strategy';

@Component({
  selector: 'app-combination-detail',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule, VideoPlayerModalComponent, LocalizedPlayPipe, LoadErrorComponent, DrillCardComponent],
  templateUrl: './play-detail.component.html',
})
export class PlayDetailComponent implements OnInit, OnDestroy {
  protected readonly PLAYBOOK_NEW = APP_ROUTES.PLAYBOOK_NEW;
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private playsService = inject(PlaysService);
  uiService = inject(PlaysUiService);
  private readonly drillService = inject(DrillService);
  private readonly playbookBuilder = inject(PlaybookBuilderService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  private readonly pageTitle = inject(PageTitleStrategy);

  private destroy$ = new Subject<void>();
  /** Unsaved play from the admin editor; when set, nothing is loaded. */
  readonly previewPlay = input<FirestorePlays>();
  play = signal<FirestorePlays | null>(null);

  /** Drills that prepare for this play, in the order of the list; deleted drills are left out. */
  readonly relatedDrills = computed(() => {
    const ids = this.play()?.relatedDrillIds;
    if (!ids?.length) return [];
    const drills = new Map(this.drillService.drills().map(drill => [drill.id, drill]));
    return ids.flatMap(id => drills.get(id) ?? []);
  });

  loader = signal(true);
  readonly hasError = signal(false);
  private readonly reload$ = new BehaviorSubject<void>(undefined);

  private readonly PLACEHOLDER_IMAGE = 'assets/images/logo.png';

  get getImageUrl(): string {
    return resolveImageUrl(this.play()?.imageUrl, this.PLACEHOLDER_IMAGE);
  }

  @ViewChild(VideoPlayerModalComponent) videoPlayer!: VideoPlayerModalComponent;

  openVideo(url: string) {
    this.videoPlayer.open(url);
  }

  constructor() {
    effect(() => {
      const preview = this.previewPlay();
      if (preview) this.play.set(preview);
    });
  }

  ngOnInit() {
    if (this.previewPlay()) return;
    combineLatest([this.route.paramMap, this.reload$]).pipe(
      switchMap(([params]) => {
        this.loader.set(true);
        this.hasError.set(false);
        this.play.set(null);
        return this.playsService.getById(params.get('id') || '').pipe(
          catchError(() => { this.hasError.set(true); return of(undefined); })
        );
      }),
      takeUntil(this.destroy$)
    ).subscribe(play => {
      this.play.set(play || null);
      this.loader.set(false);
      if (play) this.pageTitle.setName(lang => localizedName(play.translations, lang));
      if (!play && !this.hasError()) this.goBack();
    });
  }

  retry(): void { this.reload$.next(); }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  openDrill(id: string): void {
    if (!this.previewPlay()) this.router.navigate([APP_ROUTES.DRILL_DETAIL(id)]);
  }

  /** Adds the play to the draft of a new playbook, which waits in the builder. */
  addToPlaybook(play: FirestorePlays): void {
    if (this.previewPlay()) return;
    const result = this.playbookBuilder.addPlay(play);
    const key = { added: 'ADDED', duplicate: 'DUPLICATE', full: 'FULL' }[result];
    this.toast[result === 'added' ? 'success' : 'error'](this.translate.instant(`PLAYBOOKS.${key}`));
  }

  goBack() {
    this.router.navigate([APP_ROUTES.PLAYS]);
  }
}

