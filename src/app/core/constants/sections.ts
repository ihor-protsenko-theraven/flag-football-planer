import { APP_ROUTES } from './routes';

/** Main sections in the order of the menu. `icon` is an SVG path drawn with a stroke. */
export const SECTIONS = [
  { route: APP_ROUTES.DRILLS, label: 'NAV.DRILLS', icon: 'M13 10V3L4 14h7v7l9-11h-7z' },
  { route: APP_ROUTES.PLAYS, label: 'NAV.PLAYS', icon: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6' },
  { route: APP_ROUTES.TRAININGS, label: 'NAV.TRAININGS', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { route: APP_ROUTES.PLAYBOOKS, label: 'NAV.PLAYBOOKS', icon: 'M12 6.25v13m0-13C10.8 5.5 9.2 5 7.5 5S4.2 5.5 3 6.25v13C4.2 18.5 5.8 18 7.5 18s3.3.5 4.5 1.25m0-13C13.2 5.5 14.8 5 16.5 5s3.3.5 4.5 1.25v13c-1.2-.75-2.8-1.25-4.5-1.25s-3.3.5-4.5 1.25' }
] as const;
