import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, map } from 'rxjs';
import { SECTIONS } from '../../core/constants/sections';

/** Phone menu of the section pages. Other pages have their own button at the bottom. */
@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, TranslatePipe],
  template: `
    @if (active()) {
    <div class="h-20 lg:hidden"></div>
    <nav [attr.aria-label]="'COMMON.SECTIONS' | translate"
      class="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 safe-pb">
      @for (section of sections; track section.route) {
      <a [routerLink]="section.route" [attr.aria-current]="active() === section.route ? 'page' : null"
        class="flex flex-col items-center justify-center gap-1 h-16 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-green-500/20"
        [class]="active() === section.route ? 'text-green-700 dark:text-green-400' : 'text-slate-500 dark:text-slate-400'">
        <svg class="w-6 h-6" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" [attr.d]="section.icon" />
        </svg>
        {{ section.label | translate }}
      </a>
      }
    </nav>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BottomNavComponent {
  private readonly router = inject(Router);
  protected readonly sections = SECTIONS;
  private readonly url = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    map(event => event.urlAfterRedirects)
  ), { initialValue: this.router.url });
  protected readonly active = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return SECTIONS.find(section => section.route === path)?.route;
  });
}
