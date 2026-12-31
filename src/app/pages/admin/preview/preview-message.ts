import { FirestoreDrill } from '../../../models/drill.model';
import { FirestorePlays } from '../../../models/plays.model';

export type PreviewContent =
  | { kind: 'drill'; item: FirestoreDrill }
  | { kind: 'play'; item: FirestorePlays };

export type PreviewView = 'card' | 'page';

/** The preview frame tells the editor that it can receive a draft. */
export const PREVIEW_READY = 'ffp-preview-ready';
export const PREVIEW_DRAFT = 'ffp-preview-draft';

/** The editor sends the unsaved form to the preview frame. */
export interface PreviewDraftMessage {
  type: typeof PREVIEW_DRAFT;
  content: PreviewContent;
  view: PreviewView;
  lang: 'en' | 'uk';
}
