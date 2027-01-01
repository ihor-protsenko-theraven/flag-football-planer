import { Routes } from '@angular/router';
import { ROUTE_PATTERNS } from './core/constants/routes';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: `/${ROUTE_PATTERNS.DRILLS}`, pathMatch: 'full' },
  {
    path: ROUTE_PATTERNS.DRILLS,
    title: 'NAV.DRILLS',
    loadComponent: () => import('./pages/drill-catalog/drill-catalog.component').then(m => m.DrillCatalogComponent)
  },
  {
    path: ROUTE_PATTERNS.DRILL_DETAIL,
    title: 'NAV.DRILLS',
    loadComponent: () => import('./pages/drill-detail/drill-detail.component').then(m => m.DrillDetailComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAININGS,  // Public: guests see the starter set
    title: 'NAV.TRAININGS',
    loadComponent: () => import('./pages/my-trainings/my-trainings.component').then(m => m.MyTrainingsComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAINING_NEW,  // Before the detail route, which would take "new" for an id
    title: 'TRAINING_BUILDER.TITLE',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/training-builder/training-builder.component').then(m => m.TrainingBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAINING_DETAIL,  // Public: guests see the starter set
    title: 'NAV.TRAININGS',
    loadComponent: () => import('./pages/training-view/training-view.component').then(m => m.TrainingViewComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAINING_EDIT,
    title: 'TRAINING_BUILDER.EDIT_TITLE',
    canActivate: [authGuard],
    data: { mode: 'edit' },
    loadComponent: () => import('./pages/training-builder/training-builder.component').then(m => m.TrainingBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAINING_COPY,
    title: 'TRAINING_BUILDER.COPY_TITLE',
    canActivate: [authGuard],
    data: { mode: 'copy' },
    loadComponent: () => import('./pages/training-builder/training-builder.component').then(m => m.TrainingBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYS,
    title: 'NAV.PLAYS',
    loadComponent: () => import('./pages/plays-catalog/plays-catalog.component').then(m => m.PlaysCatalogComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAY_DETAIL,
    title: 'NAV.PLAYS',
    loadComponent: () => import('./pages/play-detail/play-detail.component').then(m => m.PlayDetailComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOKS,  // Public: guests see the starter set
    title: 'NAV.PLAYBOOKS',
    loadComponent: () => import('./pages/playbooks/playbooks.component').then(m => m.PlaybooksComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_NEW,  // Before the detail route, which would take "new" for an id
    title: 'PLAYBOOKS.BUILDER.TITLE',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/playbook-builder/playbook-builder.component').then(m => m.PlaybookBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_DETAIL,  // Public: guests see the starter set
    title: 'NAV.PLAYBOOKS',
    loadComponent: () => import('./pages/playbook-view/playbook-view.component').then(m => m.PlaybookViewComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_EDIT,
    title: 'PLAYBOOKS.BUILDER.EDIT_TITLE',
    canActivate: [authGuard],
    data: { mode: 'edit' },
    loadComponent: () => import('./pages/playbook-builder/playbook-builder.component').then(m => m.PlaybookBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_COPY,
    title: 'PLAYBOOKS.BUILDER.COPY_TITLE',
    canActivate: [authGuard],
    data: { mode: 'copy' },
    loadComponent: () => import('./pages/playbook-builder/playbook-builder.component').then(m => m.PlaybookBuilderComponent)
  },

  {
    path: ROUTE_PATTERNS.LOGIN,
    title: 'LOGIN.TITLE',
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent)
  },

  // Addresses used before 2027, kept for saved links
  { path: 'catalog', redirectTo: ROUTE_PATTERNS.DRILLS },
  { path: 'catalog/:id', redirectTo: ROUTE_PATTERNS.DRILL_DETAIL },
  { path: 'builder', redirectTo: ROUTE_PATTERNS.TRAINING_NEW },

  // Admin Routes
  { path: ROUTE_PATTERNS.ADMIN.LOGIN, title: 'ADMIN_LOGIN.TITLE', loadComponent: () => import('./pages/admin/login/admin-login.component').then(m => m.AdminLoginComponent) },
  {
    path: ROUTE_PATTERNS.ADMIN.ROOT,
    title: 'ADMIN_DASHBOARD.TITLE',
    loadChildren: () => import('./pages/admin/admin.routes').then(m => m.ADMIN_ROUTES)
  },

  { path: '**', redirectTo: `/${ROUTE_PATTERNS.DRILLS}` }
];


