import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './services/auth.service';

const authGuard = () => {
  const token = inject(AuthService).getToken();
  if (token) return true;
  inject(Router).navigate(['/login']);
  return false;
};

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent)
  },
  {
    path: 'stocks',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/stocks/stocks.component').then(m => m.StocksComponent)
  },
    {
        path: 'warehouses',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/warehouses/warehouses.component').then(m => m.WarehousesComponent)
    },
    {
        path: 'orders',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/orders/orders.component').then(m => m.OrdersComponent)
    },
  { path: '**', redirectTo: 'dashboard' }
];
