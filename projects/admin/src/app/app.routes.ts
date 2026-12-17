import { inject } from '@angular/core';
import { Router, type CanActivateFn, type Routes } from '@angular/router';
import { Api } from './api';
import { PORTAL } from './portal';

const signedIn: CanActivateFn = () => inject(Api).user()?.role === PORTAL || inject(Router).parseUrl('/login');
const signedOut: CanActivateFn = () => inject(Api).user()?.role !== PORTAL || inject(Router).parseUrl('/');

/** admin.mondalautomobiles.com */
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

/** vendor.mondalautomobiles.com: only the jobs assigned to the signed-in vendor. */
export const vendorRoutes: Routes = [
  { path: 'login', canActivate: [signedOut], loadComponent: () => import('./login').then((m) => m.Login), title: 'Vendor sign in · Mondal Automobiles' },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./vendor/vendor-shell').then((m) => m.VendorShell),
    children: [
      { path: 'jobs', loadComponent: () => import('./vendor/jobs').then((m) => m.Jobs), title: 'My jobs · Mondal Automobiles' },
      { path: 'jobs/:id', loadComponent: () => import('./vendor/job-detail').then((m) => m.JobDetail), title: 'Job · Mondal Automobiles' },
      { path: '', pathMatch: 'full', redirectTo: 'jobs' },
    ],
  },
  { path: '**', redirectTo: '' },
];
