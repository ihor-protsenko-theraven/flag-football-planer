import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { PlaysService } from '../../services/plays/plays.service';
import { PlaysCatalogComponent } from './plays-catalog.component';

describe('PlaysCatalogComponent format filter', () => {
  const filterAndSearchPlays = vi.fn(() => []);
  const navigate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({ providers: [
      provideTranslateService(),
      { provide: PlaysService, useValue: { state: signal({ status: 'ready' }), plays: signal([]), filterAndSearchPlays } },
      { provide: ActivatedRoute, useValue: { queryParams: of({ format: '4v4' }) } },
      { provide: Router, useValue: { navigate } }
    ] });
  });

  it('takes the format from the link and removes it when filters are cleared', () => {
    const fixture = TestBed.createComponent(PlaysCatalogComponent);
    fixture.detectChanges();
    expect(filterAndSearchPlays).toHaveBeenLastCalledWith('', 'all', 'all', '4v4');
    expect(fixture.componentInstance.activeFiltersCount()).toBe(1);

    fixture.componentInstance.setFormat('5v5');
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: { format: '5v5' } }));

    fixture.componentInstance.clearFilters();
    expect(fixture.componentInstance.areFiltersActive()).toBe(false);
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: {} }));
  });
});
