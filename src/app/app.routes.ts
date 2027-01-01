import { Routes } from '@angular/router';
import { ROUTE_PATTERNS } from './core/constants/routes';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: `/${ROUTE_PATTERNS.CATALOG}`, pathMatch: 'full' },
  {
    path: ROUTE_PATTERNS.CATALOG,
    loadComponent: () => import('./pages/drill-catalog/drill-catalog.component').then(m => m.DrillCatalogComponent)
  },
  {
    path: ROUTE_PATTERNS.CATALOG_DETAIL,
    loadComponent: () => import('./pages/drill-detail/drill-detail.component').then(m => m.DrillDetailComponent)
  },
  {
    path: ROUTE_PATTERNS.BUILDER,
    canActivate: [authGuard],
    loadComponent: () => import('./pages/training-builder/training-builder.component').then(m => m.TrainingBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAININGS,  // Public: guests see the starter set
    loadComponent: () => import('./pages/my-trainings/my-trainings.component').then(m => m.MyTrainingsComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAINING_DETAIL,  // Public: guests see the starter set
    loadComponent: () => import('./pages/training-view/training-view.component').then(m => m.TrainingViewComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAINING_EDIT,
    canActivate: [authGuard],
    data: { mode: 'edit' },
    loadComponent: () => import('./pages/training-builder/training-builder.component').then(m => m.TrainingBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.TRAINING_COPY,
    canActivate: [authGuard],
    data: { mode: 'copy' },
    loadComponent: () => import('./pages/training-builder/training-builder.component').then(m => m.TrainingBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYS,
    loadComponent: () => import('./pages/plays-catalog/plays-catalog.component').then(m => m.PlaysCatalogComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAY_DETAIL,
    loadComponent: () => import('./pages/play-detail/play-detail.component').then(m => m.PlayDetailComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOKS,  // Public: guests see the starter set
    loadComponent: () => import('./pages/playbooks/playbooks.component').then(m => m.PlaybooksComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_NEW,  // Before the detail route, which would take "new" for an id
    canActivate: [authGuard],
    loadComponent: () => import('./pages/playbook-builder/playbook-builder.component').then(m => m.PlaybookBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_DETAIL,  // Public: guests see the starter set
    loadComponent: () => import('./pages/playbook-view/playbook-view.component').then(m => m.PlaybookViewComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_EDIT,
    canActivate: [authGuard],
    data: { mode: 'edit' },
    loadComponent: () => import('./pages/playbook-builder/playbook-builder.component').then(m => m.PlaybookBuilderComponent)
  },
  {
    path: ROUTE_PATTERNS.PLAYBOOK_COPY,
    canActivate: [authGuard],
    data: { mode: 'copy' },
    loadComponent: () => import('./pages/playbook-builder/playbook-builder.component').then(m => m.PlaybookBuilderComponent)
  },

  {
    path: ROUTE_PATTERNS.LOGIN,
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent)
  },

  // Admin Routes
  { path: ROUTE_PATTERNS.ADMIN.LOGIN, loadComponent: () => import('./pages/admin/login/admin-login.component').then(m => m.AdminLoginComponent) },
  {
    path: ROUTE_PATTERNS.ADMIN.ROOT,
    loadChildren: () => import('./pages/admin/admin.routes').then(m => m.ADMIN_ROUTES)
  },

  { path: '**', redirectTo: `/${ROUTE_PATTERNS.CATALOG}` }
];


