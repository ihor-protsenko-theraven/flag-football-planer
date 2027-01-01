import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { filter, finalize, map, of, switchMap, take, TimeoutError } from 'rxjs';

import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { APP_ROUTES } from '../../core/constants/routes';
import { resolveImageUrl } from '../../core/utils/image-url';
import { DRILL_LEVELS } from '../../models/drill.model';
import { isPlaybookGroup, NumberedPlay, Playbook, PLAYBOOK_GROUPS, PlaybookGroup, PlaybookInput, toSections } from '../../models/playbook.model';
import { Play, PlayCategory, PLAYS_CATEGORIES, PLAYS_COMPLEXITIES, PlayComplexity } from '../../models/plays.model';
import { ConfirmationService } from '../../services/confirmation.service';
import { DraftSlot } from '../../services/plans/draft-store';
import { PlaybookBuilderService, toPlaybookDraft } from '../../services/playbook/playbook-builder.service';
import { PlaybookService } from '../../services/playbook/playbook.service';
import { PlaysService } from '../../services/plays/plays.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-playbook-builder',
  standalone: true,
  imports: [FormsModule, RouterModule, DragDropModule, TranslateModule, LoadErrorComponent],
  templateUrl: './playbook-builder.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlaybookBuilderComponent implements OnInit {
  protected readonly APP_ROUTES = APP_ROUTES;
  private readonly playsService = inject(PlaysService);
  private readonly playbookService = inject(PlaybookService);
  private readonly builder = inject(PlaybookBuilderService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private isDestroyed = false;

  readonly mode: 'new' | 'edit' | 'copy' = this.route.snapshot.data['mode'] ?? 'new';
  private readonly sourceId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly titleKey = {
    new: 'PLAYBOOKS.BUILDER.TITLE',
    edit: 'PLAYBOOKS.BUILDER.EDIT_TITLE',
    copy: 'PLAYBOOKS.BUILDER.COPY_TITLE'
  }[this.mode];

  readonly isSaving = signal(false);
  readonly loadState = signal<'loading' | 'ready' | 'missing' | 'error'>(this.mode === 'new' ? 'ready' : 'loading');
  readonly catalogState = this.playsService.state;

  readonly categories = PLAYS_CATEGORIES;
  readonly complexities = PLAYS_COMPLEXITIES;
  readonly levels = DRILL_LEVELS;
  readonly groups = PLAYBOOK_GROUPS;

  readonly searchQuery = signal('');
  readonly category = signal<PlayCategory | 'all'>('all');
  readonly complexity = signal<PlayComplexity | 'all'>('all');
  /** Where new plays go; undefined picks the group by the category of the play. */
  readonly targetGroup = signal<PlaybookGroup | undefined>(undefined);

  // The draft lives in the service, which keeps it across page refreshes
  readonly name = this.builder.name;
  readonly description = this.builder.description;
  readonly level = this.builder.level;
  readonly plays = this.builder.plays;
  readonly draftStatus = this.builder.draftStatus;

  readonly availablePlays = computed(() =>
    this.playsService.filterAndSearchPlays(this.searchQuery(), this.category(), this.complexity()));
  private readonly catalogById = computed(() => new Map(this.playsService.plays().map(play => [play.id, play])));
  readonly sections = computed(() => toSections(this.plays(), this.catalogById()));
  readonly numbers = computed(() =>
    new Map(this.sections().flatMap(section => section.plays.map(play => [play.playId, play.number]))));

  ngOnInit(): void {
    window.scrollTo({ top: 0 });
    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
      if (this.mode !== 'new') this.builder.close(`${this.mode}:${this.sourceId}` as DraftSlot);
    });
    this.loadSource();
  }

  retryCatalog(): void { this.playsService.retry(); }

  imageUrl(play: Play): string { return resolveImageUrl(play.imageUrl, 'assets/images/logo.png'); }

  togglePlay(play: Play): void {
    if (this.numbers().has(play.id)) {
      this.builder.removePlay(play.id);
    } else if (this.builder.addPlay(play, this.targetGroup()) === 'full') {
      this.toast.error(this.translate.instant('PLAYBOOKS.FULL'));
    }
  }

  removePlay(playId: string): void { this.builder.removePlay(playId); }

  onDrop(event: CdkDragDrop<PlaybookGroup, PlaybookGroup, NumberedPlay>): void {
    if (event.previousContainer === event.container && event.previousIndex === event.currentIndex) return;
    this.builder.movePlay(event.item.data.playId, event.container.data, event.currentIndex);
  }

  /** Moves by one place inside the group, for the keyboard and for small screens. */
  shiftPlay(item: NumberedPlay, index: number, step: -1 | 1): void {
    this.builder.movePlay(item.playId, item.group, index + step);
  }

  changeGroup(item: NumberedPlay, group: string): void {
    if (isPlaybookGroup(group)) this.builder.movePlay(item.playId, group);
  }

  onNotesChange(playId: string, notes: string): void { this.builder.updateNotes(playId, notes); }

  clearPlays(): void {
    this.ask('PLAYBOOKS.BUILDER.CONFIRM_CLEAR', 'COMMON.CLEAR_ALL', () => this.builder.clearPlays());
  }

  canSave(): boolean {
    return this.loadState() === 'ready' && !this.isSaving() && !!this.name().trim() && !!this.plays().length;
  }

  save(): void {
    if (this.isSaving()) return;
    if (!this.canSave()) {
      this.toast.error(this.translate.instant('PLAYBOOKS.BUILDER.SAVE_ERROR'));
      return;
    }
    const playbook: PlaybookInput = {
      name: this.name(), description: this.description() || null, level: this.level(), plays: this.plays()
    };
    const slot = this.builder.slot();
    const snapshot = this.builder.snapshot();
    const identity = this.mode === 'edit'
      ? undefined
      : this.builder.ensureIdentity(() => this.playbookService.newIdentity());
    const save$ = identity
      ? this.playbookService.create(playbook, identity)
      : this.playbookService.update(this.sourceId, playbook);

    this.isSaving.set(true);
    // Not tied to the component: the coach has to learn the outcome even after leaving the page
    save$.pipe(
      finalize(() => this.isSaving.set(false))
    ).subscribe({
      next: () => {
        this.toast.success(this.translate.instant('PLAYBOOKS.BUILDER.SAVE_SUCCESS'));
        const isDraftDone = this.builder.markSaved(slot, snapshot);
        // Straight to the saved playbook, where the PDF buttons are
        if (isDraftDone && !this.isDestroyed) {
          this.router.navigate([APP_ROUTES.PLAYBOOK_DETAIL(identity?.id ?? this.sourceId)]);
        }
      },
      error: error => {
        console.error('Error saving playbook:', error);
        const key = error instanceof TimeoutError ? 'SAVE_TIMEOUT' : 'SAVE_FAILED';
        this.toast.error(this.translate.instant(`PLAYBOOKS.BUILDER.${key}`), 8000);
      }
    });
  }

  cancel(): void {
    if (!this.builder.isDirty()) {
      this.leave();
      return;
    }
    this.ask('PLAYBOOKS.BUILDER.CONFIRM_RESET', 'PLAYBOOKS.BUILDER.DISCARD', () => {
      this.builder.discard();
      this.leave();
    });
  }

  /** Loads the playbook to edit or copy. A new one has nothing to load. */
  loadSource(): void {
    if (this.mode === 'new') {
      this.builder.open('new');
      return;
    }
    this.loadState.set('loading');
    this.playbookService.load(this.sourceId).pipe(
      switchMap(playbook => {
        if (!playbook) return of(undefined);
        if (this.mode === 'edit') {
          return this.playbookService.checkCanManage(playbook).pipe(map(allowed => allowed ? playbook : undefined));
        }
        // get() waits for the translation file, which may still be loading after a refresh
        return this.translate.get('PLAYBOOKS.BUILDER.COPY_NAME', { name: playbook.name }).pipe(
          take(1),
          map((name: string): Playbook => ({ ...playbook, name }))
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: playbook => {
        if (!playbook) {
          this.loadState.set('missing');
          return;
        }
        this.builder.open(`${this.mode}:${this.sourceId}` as DraftSlot, toPlaybookDraft(playbook));
        this.loadState.set('ready');
      },
      error: error => {
        console.error('Error loading playbook:', error);
        // Access rules answer the same for a deleted playbook and for someone else's; retrying cannot help
        this.loadState.set(error?.code === 'permission-denied' ? 'missing' : 'error');
      }
    });
  }

  private ask(messageKey: string, confirmKey: string, action: () => void): void {
    this.confirmation.confirm({
      title: this.translate.instant('CONFIRMATION.TITLE'),
      message: this.translate.instant(messageKey),
      confirmText: this.translate.instant(confirmKey),
      cancelText: this.translate.instant('COMMON.CANCEL')
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(action);
  }

  private leave(): void {
    this.router.navigate([this.mode === 'edit' ? APP_ROUTES.PLAYBOOK_DETAIL(this.sourceId) : APP_ROUTES.PLAYBOOKS]);
  }
}
