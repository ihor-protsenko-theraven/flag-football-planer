import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { APP_ROUTES } from '../../core/constants/routes';
import { addDays, dayKey, scheduledDay, Training } from '../../models/training.model';
import { LanguageService } from '../../services/language.service';

interface CalendarDay {
  key: string;
  number: number;
  label: string;
  isInMonth: boolean;
  trainings: Training[];
}

/** A month of trainings. Days are `yyyy-mm-dd` keys, so time zones can't move a training. */
@Component({
  selector: 'app-training-calendar',
  imports: [RouterLink, TranslateModule],
  templateUrl: './training-calendar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TrainingCalendarComponent {
  protected readonly APP_ROUTES = APP_ROUTES;
  private readonly language = inject(LanguageService);

  readonly trainings = input.required<Training[]>();
  /** The selected day; its month is the one on screen. */
  readonly day = input.required<string>();
  readonly today = input.required<string>();
  readonly dayChange = output<string>();

  private readonly locale = computed(() => this.language.current() === 'uk' ? 'uk-UA' : 'en-US');
  private readonly month = computed(() => this.day().slice(0, 7));

  private readonly byDay = computed(() => {
    const days = new Map<string, Training[]>();
    for (const training of this.trainings()) {
      const key = scheduledDay(training);
      if (key) days.set(key, [...days.get(key) ?? [], training]);
    }
    days.forEach(list => list.sort((a, b) => (a.scheduledTime ?? '').localeCompare(b.scheduledTime ?? '')));
    return days;
  });

  readonly monthTitle = computed(() => `${this.format(this.day(), { month: 'long' })} ${this.day().slice(0, 4)}`);
  readonly dayTitle = computed(() => this.format(this.day(), { weekday: 'long', day: 'numeric', month: 'long' }));
  readonly dayTrainings = computed(() => this.byDay().get(this.day()) ?? []);
  readonly unscheduledCount = computed(() => this.trainings().filter(training => !scheduledDay(training)).length);

  /** Whole weeks from Monday that cover the month. */
  readonly days = computed<CalendarDay[]>(() => {
    const first = `${this.month()}-01`;
    const offset = (new Date(first).getUTCDay() + 6) % 7;
    const length = new Date(Date.UTC(+first.slice(0, 4), +first.slice(5, 7), 0)).getUTCDate();
    return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, index) => {
      const key = addDays(first, index - offset);
      return {
        key,
        number: +key.slice(8),
        label: this.format(key, { day: 'numeric', month: 'long' }),
        isInMonth: key.startsWith(this.month()),
        trainings: this.byDay().get(key) ?? []
      };
    });
  });
  readonly weekdays = computed(() => this.days().slice(0, 7).map(day => this.format(day.key, { weekday: 'short' })));

  showMonth(step: 1 | -1): void {
    const first = new Date(Date.UTC(+this.day().slice(0, 4), +this.day().slice(5, 7) - 1 + step, 1));
    const key = dayKey(first);
    this.dayChange.emit(this.today().startsWith(key.slice(0, 7)) ? this.today() : key);
  }

  private format(key: string, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(this.locale(), { ...options, timeZone: 'UTC' }).format(new Date(key));
  }
}
