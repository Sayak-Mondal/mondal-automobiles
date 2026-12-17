import { inject } from '@angular/core';
import { Router, type CanActivateFn, type Routes } from '@angular/router';
import { Api } from './api';

const signedIn: CanActivateFn = () => inject(Api).signedIn() || inject(Router).parseUrl('/login');
const signedOut: CanActivateFn = () => !inject(Api).signedIn() || inject(Router).parseUrl('/bookings');

export const routes: Routes = [
  { path: 'login', canActivate: [signedOut], loadComponent: () => import('./login').then((m) => m.Login), title: 'Sign in · Mondal Automobiles' },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./shell').then((m) => m.Shell),
    children: [
      { path: 'bookings', loadComponent: () => import('./bookings').then((m) => m.Bookings), title: 'Bookings · Mondal Automobiles' },
      { path: 'bookings/:id', loadComponent: () => import('./booking-detail').then((m) => m.BookingDetail), title: 'Booking · Mondal Automobiles' },
      { path: 'team', loadComponent: () => import('./team').then((m) => m.Team), title: 'Team · Mondal Automobiles' },
      { path: '', pathMatch: 'full', redirectTo: 'bookings' },
    ],
  },
  { path: '**', redirectTo: '' },
];
