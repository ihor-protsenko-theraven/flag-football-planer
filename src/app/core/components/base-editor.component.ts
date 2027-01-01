import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Observable, of, Subject, takeUntil } from 'rxjs';
import { ToastService } from '../../services/toast.service';
import { ConfirmationService } from '../../services/confirmation.service';
import { APP_ROUTES, RoutePath } from '../constants/routes';
import { CrudService } from '../interfaces/crud-service.interface';

@Component({ template: '' })
export abstract class BaseEditorComponent<T extends { id: string; translations?: any }> implements OnInit, OnDestroy {
  protected readonly fb = inject(FormBuilder);
  protected readonly toast = inject(ToastService);
  protected readonly confirmationService = inject(ConfirmationService);
  protected readonly translate = inject(TranslateService);
  protected readonly route = inject(ActivatedRoute);
  protected readonly router = inject(Router);
  protected readonly APP_ROUTES = APP_ROUTES;

  // --- Dependency Injection via Abstract Getters ---
  protected abstract get service(): CrudService<T>;

  protected abstract get translationKeyPrefix(): string; // e.g., 'PLAY_EDITOR' or 'ADMIN_EDITOR'
  protected abstract get listRoute(): string; // e.g., '/admin/plays' or '/admin/drills'

  protected readonly destroy$ = new Subject<void>();

  public allItems = signal<T[]>([]);
  public selectedItemId = signal<string | null>(null);
  public isCreating = signal(true);
  public isSaving = signal(false);
  public isLoading = signal(false);
  /** Phones show either the list or the form. */
  public mobileListVisible = signal(false);

  /** Copy of the unsaved form while its preview is open. */
  public previewItem = signal<T | null>(null);

  public interfaceLang = signal<'en' | 'uk'>('en');
  public activeFormTab = signal<'en' | 'uk'>('en');

  public editorForm!: FormGroup;

  ngOnInit(): void {
    this.updateInterfaceLang(this.translate.currentLang);
    this.editorForm = this.initForm();

    // Listen to interface language changes
    this.translate.onLangChange
      .pipe(takeUntil(this.destroy$))
      .subscribe(e => this.updateInterfaceLang(e.lang));

    // Listen to route params
    this.route.paramMap
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        const id = params.get('id');
        this.handleRouteId(id);
        this.mobileListVisible.set(!id);
      });

    // Load list for sidebar
    this.service.getAllList()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => this.allItems.set(data),
        error: (err) => {
          console.error(err);
          this.toast.error(this.translate.instant('EDITOR.COMMON.MESSAGES.FETCH_ERROR'));
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected updateInterfaceLang(lang: string): void {
    const safeLang = lang === 'uk' ? 'uk' : 'en';
    this.interfaceLang.set(safeLang);
    // Sync active tab with interface lang on load or change if form is clean
    if (this.editorForm?.pristine) {
      this.activeFormTab.set(safeLang);
    }
  }

  /** Opens another item, or an empty form, from the list. */
  public openItem(id: string | null): void {
    if (id && id === this.selectedItemId()) {
      this.mobileListVisible.set(false);
      return;
    }
    this.confirmDiscard().subscribe(confirmed => {
      if (!confirmed) return;
      this.handleRouteId(id);
      this.mobileListVisible.set(false);
    });
  }

  /** Asks only when there is something to lose. */
  public confirmDiscard(): Observable<boolean> {
    if (!this.editorForm.dirty) return of(true);
    return this.confirmationService.confirm({
      title: this.translate.instant('CONFIRMATION.TITLE'),
      message: this.translate.instant('COMMON.DISCARD_CHANGES'),
      confirmText: this.translate.instant('COMMON.CONFIRM_DISCARD'),
      cancelText: this.translate.instant('COMMON.KEEP_EDITING'),
      isDestructive: true
    });
  }

  protected handleRouteId(id: string | null): void {
    if (id) {
      this.selectedItemId.set(id);
      this.isCreating.set(false);
      this.loadItem(id);
    } else {
      this.selectedItemId.set(null);
      this.isCreating.set(true);
      this.resetToNew();
    }
  }

  private loadItem(id: string): void {
    this.isLoading.set(true);
    this.service.getById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        this.isLoading.set(false);
        if (data) {
          this.populateForm(data);
        } else {
          this.toast.error(this.translate.instant('EDITOR.COMMON.MESSAGES.NOT_FOUND'));
          this.router.navigate([this.listRoute, RoutePath.NEW]);
        }
      });
  }

  public openPreview(): void {
    this.previewItem.set({ ...this.editorForm.getRawValue(), id: this.selectedItemId() ?? RoutePath.NEW });
  }

  public async save(): Promise<void> {
    this.editorForm.markAllAsTouched();

    if (this.editorForm.invalid) {
      const translations = this.editorForm.get('translations');
      const other = this.activeFormTab() === 'uk' ? 'en' : 'uk';
      // The field to fix may be in the hidden language
      if (translations?.get(this.activeFormTab())?.valid && translations.get(other)?.invalid) this.switchTab(other);
      this.toast.error(this.translate.instant('EDITOR.COMMON.MESSAGES.VALIDATION_ERROR'));
      return;
    }

    this.isSaving.set(true);
    const formData = this.editorForm.getRawValue();
    const id = this.selectedItemId();

    try {
      if (this.isCreating()) {
        const newId = await this.service.add(formData);
        this.toast.success(this.translate.instant('EDITOR.COMMON.MESSAGES.CREATE_SUCCESS'));
        this.editorForm.markAsPristine();
        this.router.navigate([this.listRoute, RoutePath.EDIT, newId], { replaceUrl: true });
      } else if (id) {
        await this.service.update(id, formData);
        this.toast.success(this.translate.instant('EDITOR.COMMON.MESSAGES.UPDATE_SUCCESS'));
        this.editorForm.markAsPristine();
      }
    } catch (error) {
      console.error(error);
      this.toast.error(this.translate.instant('EDITOR.COMMON.MESSAGES.SAVE_ERROR'));
    } finally {
      this.isSaving.set(false);
    }
  }

  public delete(id: string, displayName: string): void {
    this.confirmationService.confirm({
      title: this.translate.instant('CONFIRMATION.TITLE'),
      message: this.translate.instant('EDITOR.COMMON.MESSAGES.DELETE_CAUTION', { name: displayName }),
      confirmText: this.translate.instant('COMMON.DELETE'),
      cancelText: this.translate.instant('COMMON.CANCEL'),
      isDestructive: true
    }).subscribe(async (confirmed) => {
      if (confirmed) {
        try {
          await this.service.delete(id);
          this.toast.success(this.translate.instant('EDITOR.COMMON.MESSAGES.DELETE_SUCCESS'));
          if (this.selectedItemId() === id) {
            // The address may already be "new": choosing an item does not change it
            this.handleRouteId(null);
            this.router.navigate([this.listRoute, RoutePath.NEW]);
          }
        } catch (error) {
          console.error(error);
          this.toast.error(this.translate.instant('EDITOR.COMMON.MESSAGES.DELETE_ERROR'));
        }
      }
    });
  }

  public cancel(): void {
    this.confirmDiscard().subscribe(confirmed => {
      if (confirmed) this.executeCancel();
    });
  }

  private executeCancel(): void {
    if (this.isCreating()) {
      this.resetToNew();
    } else {
      const id = this.selectedItemId();
      if (id) {
        this.loadItem(id);
      }
    }
    this.editorForm.markAsPristine();
    this.mobileListVisible.set(true);
  }

  public switchTab(lang: 'en' | 'uk'): void {
    this.activeFormTab.set(lang);
  }

  /** Component-specific form initialization */
  protected abstract initForm(): FormGroup;

  /** Component-specific form population */
  protected abstract populateForm(data: T): void;

  /** Component-specific form reset for new item */
  protected abstract resetToNew(): void;
}
