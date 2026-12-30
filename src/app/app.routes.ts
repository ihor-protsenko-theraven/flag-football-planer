import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
    { path: '', redirectTo: '/catalog', pathMatch: 'full' },
    { path: 'catalog', loadComponent: () => import('./pages/drill-catalog/drill-catalog.component').then(m => m.DrillCatalogComponent) },
    { path: 'catalog/:id', loadComponent: () => import('./pages/drill-detail/drill-detail.component').then(m => m.DrillDetailComponent) },
    { path: 'builder', loadComponent: () => import('./pages/training-builder/training-builder.component').then(m => m.TrainingBuilderComponent) },
    { path: 'trainings', loadComponent: () => import('./pages/my-trainings/my-trainings.component').then(m => m.MyTrainingsComponent) },
    { path: 'trainings/:id', loadComponent: () => import('./pages/training-view/training-view.component').then(m => m.TrainingViewComponent) },
    {
        path: 'combinations',
        loadComponent: () => import('./pages/combinations-catalog/combinations-catalog.component').then(m => m.CombinationsCatalogComponent)
    },
    {
        path: 'combinations/:id',
        loadComponent: () => import('./pages/combination-detail/combination-detail.component').then(m => m.CombinationDetailComponent)
    },

    // Admin Routes
    { path: 'admin/login', loadComponent: () => import('./pages/admin/login/admin-login.component').then(m => m.AdminLoginComponent) },
    {
        path: 'admin/editor',
        loadComponent: () => import('./pages/admin/editor/drill-editor.component').then(m => m.DrillEditorComponent),
        canActivate: [adminGuard]
    },

    { path: '**', redirectTo: '/catalog' }
];


