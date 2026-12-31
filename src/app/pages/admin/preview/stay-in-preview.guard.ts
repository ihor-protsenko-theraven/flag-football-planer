import { CanDeactivateFn } from '@angular/router';

/** Links inside the preview must not open other pages in the frame. */
export const stayInPreview: CanDeactivateFn<unknown> = () => false;
