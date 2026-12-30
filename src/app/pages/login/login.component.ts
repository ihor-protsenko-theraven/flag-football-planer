import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { APP_ROUTES } from '../../core/constants/routes';
import { ToastService } from '../../services/toast.service';

const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <div class="min-h-[80vh] flex flex-col justify-center py-12 px-4">
      <div class="mx-auto w-full max-w-md text-center">
        <h2 class="text-4xl font-display font-black text-slate-900 dark:text-white tracking-tight">
          {{ 'LOGIN.TITLE' | translate }}
        </h2>
        <p class="mt-2 text-sm text-slate-500 dark:text-slate-400 font-medium">
          {{ 'LOGIN.SUBTITLE' | translate }}
        </p>
        <button type="button" (click)="signIn()" [disabled]="isLoading()"
                class="mt-8 w-full flex justify-center items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold py-4 px-6 rounded-2xl shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-green-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
          <svg class="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8a10.1 10.1 0 0 1-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1z"/>
            <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.9-12.3-9.1H4.4v5.7A22 22 0 0 0 24 46z"/>
            <path fill="#FBBC05" d="M11.7 28.1a13.2 13.2 0 0 1 0-8.4V14H4.4a22 22 0 0 0 0 19.8z"/>
            <path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3A21.9 21.9 0 0 0 4.4 14l7.3 5.7c1.8-5.2 6.6-9 12.3-9z"/>
          </svg>
          {{ (isLoading() ? 'ADMIN_LOGIN.AUTHENTICATING' : 'LOGIN.GOOGLE') | translate }}
        </button>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  readonly isLoading = signal(false);

  async signIn(): Promise<void> {
    if (this.isLoading()) return;
    this.isLoading.set(true);
    try {
      const user = await this.auth.signInWithGoogle();
      let target = this.returnUrl();
      if (target.startsWith(APP_ROUTES.ADMIN.ROOT) && !(await this.auth.isAdmin(user))) {
        this.toast.error(this.translate.instant('ADMIN_LOGIN.FORBIDDEN'));
        target = APP_ROUTES.TRAININGS;
      }
      await this.router.navigateByUrl(target);
    } catch (error: unknown) {
      const code = (error as { code?: string }).code ?? '';
      if (CANCELLED.includes(code)) return;
      console.error('Login Error:', error);
      this.toast.error(this.translate.instant(
        code === 'auth/popup-blocked' ? 'LOGIN.POPUP_BLOCKED' : 'LOGIN.ERROR'
      ));
    } finally {
      this.isLoading.set(false);
    }
  }

  private returnUrl(): string {
    const url: unknown = this.route.snapshot.queryParams['returnUrl'];
    return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : APP_ROUTES.TRAININGS;
  }
}
