import { resolveImageUrl } from './image-url';

describe('resolveImageUrl', () => {
  const fallback = 'assets/images/logo.png';

  it('maps old bundled .jpg paths to .webp', () => {
    expect(resolveImageUrl('assets/images/drills_images_preview/drill_001.jpg', fallback))
      .toBe('assets/images/drills_images_preview/drill_001.webp');
    expect(resolveImageUrl('/assets/images/drills_images_preview/drill_100.jpg', fallback))
      .toBe('/assets/images/drills_images_preview/drill_100.webp');
    expect(resolveImageUrl('assets/images/combinations/tampa_2.jpg', fallback))
      .toBe('assets/images/combinations/tampa_2.webp');
  });

  it('leaves every other address alone', () => {
    for (const url of [
      'assets/images/drills_images_preview/drill_001.webp',
      'assets/images/drills_images_preview/drill_101.jpg',
      'assets/images/plays/trips-1.png',
      'https://example.com/assets/images/combinations/tampa_2.jpg'
    ]) {
      expect(resolveImageUrl(url, fallback)).toBe(url);
    }
  });

  it('uses the fallback when there is no image', () => {
    expect(resolveImageUrl('', fallback)).toBe(fallback);
    expect(resolveImageUrl(undefined, fallback)).toBe(fallback);
  });
});
