import { TestBed } from '@angular/core/testing';
import { VideoPlayerModalComponent } from './video-player-modal.component';

describe('VideoPlayerModalComponent', () => {
  const embedUrlOf = (rawUrl: string) => {
    const player = TestBed.createComponent(VideoPlayerModalComponent).componentInstance;
    player.open(rawUrl);
    const url = player.isOpen() ? String(player.safeVideoUrl()) : null;
    player.close();
    return url;
  };

  it.each([
    'https://www.instagram.com/reel/DQjD-0xjJ3L/',
    'https://www.instagram.com/reels/DQjD-0xjJ3L/',
    'https://www.instagram.com/p/DQjD-0xjJ3L/?igsh=abc',
    'https://www.instagram.com/flagplays_5v5/reel/DQjD-0xjJ3L/',
  ])('embeds %s', (url) => {
    expect(embedUrlOf(url)).toContain('https://www.instagram.com/p/DQjD-0xjJ3L/embed');
  });

  it('does not open a profile link', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(embedUrlOf('https://www.instagram.com/flagplays_5v5')).toBeNull();
  });
});
