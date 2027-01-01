import { CanDeactivateFn } from '@angular/router';
import { BaseEditorComponent } from '../../core/components/base-editor.component';

export const keepUnsavedChanges: CanDeactivateFn<BaseEditorComponent<{ id: string }>> = editor => editor.confirmDiscard();
