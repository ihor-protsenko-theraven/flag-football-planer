import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { PlayCategory, PlayComplexity, PlayFormat, PLAYS_CATEGORIES, PLAYS_COMPLEXITIES, PLAYS_FORMATS } from '../../models/plays.model';
import { PlaysService } from '../../services/plays/plays.service';
import { PlaysUiService } from '../../services/plays/plays-ui.service';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { PlayCardComponent } from '../../components/play-card/play-card.component';

@Component({
  selector: 'app-combinations-catalog',
  standalone: true,
  imports: [CommonModule, FormsModule, PlayCardComponent, TranslateModule, LoadErrorComponent],
  templateUrl: './plays-catalog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlaysCatalogComponent implements OnInit, OnDestroy {
  private playsService = inject(PlaysService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private translate = inject(TranslateService);
  protected playsUi = inject(PlaysUiService);

  readonly categories = PLAYS_CATEGORIES;
  readonly complexities = PLAYS_COMPLEXITIES;
  readonly formats = PLAYS_FORMATS;

  readonly isLoading = computed(() => this.playsService.state().status === 'loading');
  readonly hasError = computed(() => this.playsService.state().status === 'error');
  retry(): void { this.playsService.retry(); }

  // Filter Signals
  searchQuery = signal('');
  selectedCategory = signal<PlayCategory | 'all'>('all');
  selectedComplexity = signal<PlayComplexity | 'all'>('all');
  selectedFormat = signal<PlayFormat | 'all'>('all');
  isMobileFiltersOpen = signal(false);

  private routeSub?: Subscription;

  ngOnInit(): void {
    // Sync filters with URL on init
    this.routeSub = this.route.queryParams.subscribe(params => {
      if (params['search']) this.searchQuery.set(params['search']);
      if (params['category']) this.selectedCategory.set(params['category'] as PlayCategory);
      if (params['complexity']) this.selectedComplexity.set(params['complexity'] as PlayComplexity);
      if (params['format']) this.selectedFormat.set(params['format'] as PlayFormat);
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
  }

  // Reactive Logic
  areFiltersActive = computed(() => {
    return this.searchQuery().trim() !== '' ||
      this.selectedCategory() !== 'all' ||
      this.selectedComplexity() !== 'all' ||
      this.selectedFormat() !== 'all';
  });

  activeFiltersCount = computed(() => {
    let count = 0;
    if (this.searchQuery().trim()) count++;
    if (this.selectedCategory() !== 'all') count++;
    if (this.selectedComplexity() !== 'all') count++;
    if (this.selectedFormat() !== 'all') count++;
    return count;
  });

  filteredPlays = computed(() => {
    // Accessing plays() ensures this computed signal updates when language/data changes
    this.playsService.plays();

    const query = this.searchQuery();
    const cat = this.selectedCategory();
    const comp = this.selectedComplexity();

    return this.playsService.filterAndSearchPlays(query, cat, comp, this.selectedFormat());
  });

  // Actions
  onSearchChange(term: string) {
    this.searchQuery.set(term);
    this.updateUrl();
  }

  setCategory(cat: PlayCategory | 'all') {
    this.selectedCategory.set(cat);
    this.updateUrl();
  }

  setComplexity(lvl: PlayComplexity | 'all') {
    this.selectedComplexity.set(lvl);
    this.updateUrl();
  }

  setFormat(format: PlayFormat | 'all') {
    this.selectedFormat.set(format);
    this.updateUrl();
  }

  toggleMobileFilters() {
    this.isMobileFiltersOpen.update(v => !v);
  }

  clearFilters() {
    this.searchQuery.set('');
    this.selectedCategory.set('all');
    this.selectedComplexity.set('all');
    this.selectedFormat.set('all');
    this.updateUrl();
  }

  private updateUrl() {
    const queryParams: any = {};
    const search = this.searchQuery();
    const cat = this.selectedCategory();
    const comp = this.selectedComplexity();
    const format = this.selectedFormat();

    if (search) queryParams.search = search;
    if (cat !== 'all') queryParams.category = cat;
    if (comp !== 'all') queryParams.complexity = comp;
    if (format !== 'all') queryParams.format = format;

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true
    });
  }
}

