import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Training } from '../../models/training.model';
import { LanguageService } from '../../services/language.service';
import { TrainingCalendarComponent } from './training-calendar.component';

describe('TrainingCalendar', () => {
  const training = (id: string, date: string | null, scheduledTime: string | null = null) => ({
    id, name: id, level: 'beginner', drills: [], totalDuration: 60, createdAt: new Date(),
    scheduledDate: date ? new Date(date) : null, scheduledTime
  }) as Training;

  function setup(day: string, trainings: Training[] = [], today = '2027-01-02') {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideTranslateService(),
      { provide: LanguageService, useValue: { current: signal('en') } }
    ] });
    const fixture = TestBed.createComponent(TrainingCalendarComponent);
    fixture.componentRef.setInput('trainings', trainings);
    fixture.componentRef.setInput('day', day);
    fixture.componentRef.setInput('today', today);
    fixture.detectChanges();
    const emitted: string[] = [];
    fixture.componentInstance.dayChange.subscribe(value => emitted.push(value));
    return { calendar: fixture.componentInstance, page: fixture.nativeElement as HTMLElement, emitted };
  }

  it.each([
    ['2027-01-15', '2026-12-28', '2027-01-31'],
    ['2027-02-01', '2027-02-01', '2027-02-28'],  // Exactly four weeks
    ['2028-02-29', '2028-01-31', '2028-03-05'],
    ['2026-03-29', '2026-02-23', '2026-04-05'],  // Clocks change on the 29th in Europe
  ])('covers the month of %s with whole weeks from Monday', (day, first, last) => {
    const days = setup(day).calendar.days().map(item => item.key);
    expect([days[0], days.at(-1), days.length % 7]).toEqual([first, last, 0]);
    expect(new Set(days).size).toBe(days.length);
  });

  it('lists the trainings of the selected day by time', () => {
    const { page } = setup('2027-01-15', [
      training('late', '2027-01-15T00:00:00.000Z', '18:00'), training('early', '2027-01-15T00:00:00.000Z', '09:00'),
      training('other', '2027-01-16T00:00:00.000Z'), training('undated', null)
    ]);
    const links = [...page.querySelectorAll('a')].map(link => link.getAttribute('href'));
    expect(links).toEqual(['/trainings/early', '/trainings/late', '/trainings/new?date=2027-01-15']);
  });

  it('counts trainings that have no usable date', () =>
    expect(setup('2027-01-15', [training('undated', null), training('broken', 'nope')]).calendar.unscheduledCount()).toBe(2));

  it('opens another month on its first day, and the current month on today', () => {
    const { calendar, emitted } = setup('2026-12-31');
    calendar.showMonth(1);
    calendar.showMonth(-1);
    expect(emitted).toEqual(['2027-01-02', '2026-11-01']);
  });
});
