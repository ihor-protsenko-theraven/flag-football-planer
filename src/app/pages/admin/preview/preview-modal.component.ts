import {
  AfterViewInit, Component, computed, effect, ElementRef, HostListener, input, linkedSignal,
  OnDestroy, output, signal, viewChild
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import {
  PREVIEW_DRAFT, PREVIEW_READY, PreviewContent, PreviewDraftMessage, PreviewView
} from './preview-message';

type PreviewDevice = 'phone' | 'desktop';

const FRAME_WIDTH: Record<PreviewDevice, number> = { phone: 390, desktop: 1280 };
const PHONE_HEIGHT = 844;

/** Shows an unsaved play or drill the way it will look on the site. */
@Component({
  selector: 'app-preview-modal',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <dialog #dialog (close)="closed.emit()" aria-labelledby="preview-title"
      class="m-0 w-screen h-dvh max-w-none max-h-none bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-white">
      <div class="h-full flex flex-col">
        <header
          class="shrink-0 flex flex-wrap items-center gap-2 md:gap-3 px-4 md:px-8 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div class="mr-auto">
            <h2 id="preview-title" class="text-base md:text-xl font-black tracking-tight">
              {{ 'EDITOR.PREVIEW.TITLE' | translate }}
            </h2>
            <p class="hidden md:block text-xs text-slate-500 dark:text-slate-400">
              {{ 'EDITOR.PREVIEW.HINT' | translate }}
            </p>
          </div>

          @for (group of groups; track group.label) {
            <div role="group" [attr.aria-label]="group.label | translate"
              class="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl" [class.max-md:hidden]="group.wideOnly">
              @for (option of group.options; track option.value) {
                <button type="button" (click)="group.select(option.value)"
                  [attr.aria-pressed]="group.selected() === option.value"
                  class="px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                  [class]="group.selected() === option.value
                    ? 'bg-white dark:bg-slate-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'">
                  {{ option.label | translate }}
                </button>
              }
            </div>
          }

          <button type="button" (click)="dialog.close()" [attr.aria-label]="'EDITOR.PREVIEW.CLOSE' | translate"
            class="order-first md:order-none p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div class="flex-1 min-h-0 md:p-6">
          <div #stage class="w-full h-full flex items-center justify-center overflow-hidden">
            <div class="shrink-0 overflow-hidden bg-white dark:bg-slate-900 md:rounded-2xl md:shadow-xl"
              [style.width.px]="frame().width * frame().scale" [style.height.px]="frame().height * frame().scale">
              <iframe #iframe src="admin/preview" [attr.title]="'EDITOR.PREVIEW.TITLE' | translate"
                class="block border-0 origin-top-left" [style.width.px]="frame().width"
                [style.height.px]="frame().height" [style.transform]="'scale(' + frame().scale + ')'"></iframe>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  `
})
export class PreviewModalComponent implements AfterViewInit, OnDestroy {
  readonly content = input.required<PreviewContent>();
  readonly initialLang = input<'en' | 'uk'>('uk');
  readonly closed = output<void>();

  readonly view = signal<PreviewView>('page');
  readonly device = signal<PreviewDevice>('desktop');
  readonly lang = linkedSignal(() => this.initialLang());

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly iframe = viewChild.required<ElementRef<HTMLIFrameElement>>('iframe');
  private readonly stageSize = signal({ width: 0, height: 0 });
  private readonly frameReady = signal(false);
  private resizeObserver?: ResizeObserver;

  readonly groups = [
    {
      label: 'EDITOR.PREVIEW.VIEW', wideOnly: false,
      selected: this.view, select: (value: string) => this.view.set(value as PreviewView),
      options: [
        { value: 'page', label: 'EDITOR.PREVIEW.PAGE' },
        { value: 'card', label: 'EDITOR.PREVIEW.CARD' }
      ]
    },
    {
      // A phone shows the preview at its own width.
      label: 'EDITOR.PREVIEW.DEVICE', wideOnly: true,
      selected: this.device, select: (value: string) => this.device.set(value as PreviewDevice),
      options: [
        { value: 'desktop', label: 'EDITOR.PREVIEW.DESKTOP' },
        { value: 'phone', label: 'EDITOR.PREVIEW.PHONE' }
      ]
    },
    {
      label: 'EDITOR.PREVIEW.LANGUAGE', wideOnly: false,
      selected: this.lang, select: (value: string) => this.lang.set(value as 'en' | 'uk'),
      options: [
        { value: 'uk', label: 'EDITOR.PREVIEW.UK' },
        { value: 'en', label: 'EDITOR.PREVIEW.EN' }
      ]
    }
  ];

  /** Size of the page inside the frame, and the zoom that fits it on the screen. */
  readonly frame = computed(() => {
    const stage = this.stageSize();
    if (!stage.width || !stage.height) return { width: 0, height: 0, scale: 1 };
    if (window.innerWidth < 768) return { ...stage, scale: 1 };
    const width = FRAME_WIDTH[this.device()];
    const scale = Math.min(1, stage.width / width);
    const height = stage.height / scale;
    return { width, scale, height: this.device() === 'phone' ? Math.min(PHONE_HEIGHT, height) : height };
  });

  constructor() {
    effect(() => {
      if (!this.frameReady()) return;
      const message: PreviewDraftMessage = {
        type: PREVIEW_DRAFT, content: this.content(), view: this.view(), lang: this.lang()
      };
      this.iframe().nativeElement.contentWindow?.postMessage(message, window.location.origin);
    });
  }

  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
    this.resizeObserver = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      this.stageSize.set({ width, height });
    });
    this.resizeObserver.observe(this.stage().nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  @HostListener('window:message', ['$event'])
  onMessage(event: MessageEvent): void {
    if (event.origin !== window.location.origin) return;
    if (event.source !== this.iframe().nativeElement.contentWindow) return;
    if (event.data?.type === PREVIEW_READY) this.frameReady.set(true);
  }
}
