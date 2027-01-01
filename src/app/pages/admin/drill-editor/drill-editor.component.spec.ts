import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { DrillEditorComponent } from './drill-editor.component';
import { ConfirmationService } from '../../../services/confirmation.service';
import { DrillAdminService } from '../../../services/drill/drill-admin.service';
import { ToastService } from '../../../services/toast.service';
import { FirestoreDrill } from '../../../models/drill.model';

const drill = (id: string): FirestoreDrill => ({
  id, duration: 10, category: 'passing', level: 'beginner',
  translations: { en: { name: id, description: 'Text' }, uk: { name: id, description: 'Текст' } }
});

describe('DrillEditorComponent', () => {
  const confirm = vi.fn();
  const remove = vi.fn().mockResolvedValue(undefined);

  function setup(): DrillEditorComponent {
    confirm.mockReset();
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideTranslateService({ lang: 'uk' }),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({})) } },
      { provide: DrillAdminService, useValue: {
        getAllList: () => of([drill('first'), drill('second')]), getById: (id: string) => of(drill(id)), delete: remove
      } },
      { provide: ConfirmationService, useValue: { confirm } },
      { provide: ToastService, useValue: { error: vi.fn(), success: vi.fn() } }
    ] });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(DrillEditorComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('starts with the list on a phone and opens the form for an item', () => {
    const editor = setup();
    expect(editor.mobileListVisible()).toBe(true);
    editor.openItem('first');
    expect(editor.mobileListVisible()).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('keeps unsaved changes unless the admin agrees to lose them', () => {
    const editor = setup();
    editor.openItem('first');
    editor.editorForm.markAsDirty();

    confirm.mockReturnValue(of(false));
    editor.openItem('second');
    expect(editor.selectedItemId()).toBe('first');

    confirm.mockReturnValue(of(true));
    editor.openItem('second');
    expect(editor.selectedItemId()).toBe('second');
  });

  it('opens the language that holds the missing field', () => {
    const editor = setup();
    editor.openItem('first');
    editor.switchTab('uk');
    editor.editorForm.get('translations.en.name')!.setValue('');
    editor.save();
    expect(editor.activeFormTab()).toBe('en');
  });

  it('clears the form after the open item is deleted', async () => {
    const editor = setup();
    editor.openItem('first');
    confirm.mockReturnValue(of(true));
    editor.delete('first', 'first');
    await vi.waitFor(() => expect(editor.selectedItemId()).toBeNull());
    expect(remove).toHaveBeenCalledWith('first');
    expect(editor.editorForm.get('translations.en.name')!.value).toBe('');
  });
});
