import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login').then(m => m.Login)
  },
  {
  path: 'activar-cuenta',
  loadComponent: () =>
    import('./features/auth/activar-cuenta/activar-cuenta')
      .then(m => m.ActivarCuenta)
},
  {
    path: 'admin',
    canActivate: [authGuard],
    data: { roles: ['ADMINISTRADORA'] },
    loadComponent: () =>
      import('./pages/admin/admin').then(m => m.Admin)
  },
  {
    path: 'planning-agapex',
    canActivate: [authGuard],
    data: { roles: ['PLANIFICADOR'] },
    loadComponent: () =>
      import('./pages/planning-agapex/planning-agapex')
        .then(m => m.PlanningAgapex)
  },
  {
    path: 'planning-aerolinea',
    canActivate: [authGuard],
    data: { roles: ['RESPONSABLE_AEROLINEA'] },
    loadComponent: () =>
      import('./pages/planning-aerolinea/planning-aerolinea')
        .then(m => m.PlanningAerolinea)
  },
  {
    path: 'driver',
    canActivate: [authGuard],
    data: { roles: ['CONDUCTOR'] },
    children: [
      { path: '', loadComponent: () => import('./pages/driver/driver').then(m => m.Driver) },
      { path: ':seccion', loadComponent: () => import('./pages/driver/driver').then(m => m.Driver) }
    ]
  },
  {
    path: 'passenger',
    canActivate: [authGuard],
    data: { roles: ['PASAJERO'] },
    children: [
      { path: '', loadComponent: () => import('./pages/passenger/passenger').then(m => m.Passenger) },
      { path: ':seccion', loadComponent: () => import('./pages/passenger/passenger').then(m => m.Passenger) }
    ]
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];

