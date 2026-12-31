import { Component, HostListener, inject, OnInit, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { DrillCardComponent } from '../../../components/drill-card/drill-card.component';
import { PlayCardComponent } from '../../../components/play-card/play-card.component';
import { ThemeService } from '../../../services/theme.service';
import { DrillDetailComponent } from '../../drill-detail/drill-detail.component';
import { PlayDetailComponent } from '../../play-detail/play-detail.component';
import { PREVIEW_DRAFT, PREVIEW_READY, PreviewDraftMessage } from './preview-message';

/**
 * Runs inside the preview iframe and shows the draft with the same card and page
 * components as the site, so breakpoints follow the width of the frame.
 */
@Component({
  selector: 'app-preview-frame',
  standalone: true,
  imports: [DrillCardComponent, PlayCardComponent, DrillDetailComponent, PlayDetailComponent],
  template: `
    @if (draft(); as d) {
      @if (d.view === 'card') {
        <!-- Same grid as the catalogs, so the card gets its real width -->
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 md:gap-10">
            @if (d.content.kind === 'drill') {
              <app-drill-card [drill]="d.content.item" />
            } @else {
              <app-combination-card [play]="d.content.item" />
            }
          </div>
        </div>
      } @else if (d.content.kind === 'drill') {
        <app-drill-detail [previewDrill]="d.content.item" />
      } @else {
        <app-combination-detail [previewPlay]="d.content.item" />
      }
    }
  `
})
export class PreviewFrameComponent implements OnInit {
  private readonly translate = inject(TranslateService);
  readonly draft = signal<PreviewDraftMessage | null>(null);

  constructor() {
    // The navbar, which normally applies the theme, is hidden in the preview.
    inject(ThemeService);
  }

  ngOnInit(): void {
    window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
  }

  @HostListener('window:message', ['$event'])
  onMessage(event: MessageEvent): void {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    if (event.data?.type !== PREVIEW_DRAFT) return;
    const draft = event.data as PreviewDraftMessage;
    this.translate.use(draft.lang).subscribe(() => this.draft.set(draft));
  }
}
