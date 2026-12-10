import { Routes } from '@angular/router';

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
    loadComponent: () =>
      import('./pages/admin/admin').then(m => m.Admin)
  },
  {
    path: 'planning-agapex',
    loadComponent: () =>
      import('./pages/planning-agapex/planning-agapex')
        .then(m => m.PlanningAgapex)
  },
  {
    path: 'planning-aerolinea',
    loadComponent: () =>
      import('./pages/planning-aerolinea/planning-aerolinea')
        .then(m => m.PlanningAerolinea)
  },
  {
    path: 'driver',
    loadComponent: () =>
      import('./pages/driver/driver').then(m => m.Driver)
  },
  {
    path: 'passenger',
    loadComponent: () =>
      import('./pages/passenger/passenger').then(m => m.Passenger)
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];

