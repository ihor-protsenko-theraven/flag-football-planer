/**
 * Bundled images that used to ship as .jpg and are now .webp.
 * Limited to the known file names so that any other .jpg keeps its own path.
 */
const CONVERTED_IMAGE =
  /^(\/?assets\/images\/(?:drills_images_preview\/drill_(?:0\d\d|100)|combinations\/[a-z0-9_]+))\.jpg$/;

/** Firestore documents may still hold the old .jpg path, so it is mapped on display. */
export function resolveImageUrl(imageUrl: string | null | undefined, fallback: string): string {
  return imageUrl ? imageUrl.replace(CONVERTED_IMAGE, '$1.webp') : fallback;
}
