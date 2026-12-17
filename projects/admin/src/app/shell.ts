import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api } from './api';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/bookings">
        <span class="brand-mark">MA</span>
        <span><strong>Mondal</strong><small>Admin</small></span>
      </a>
      <nav class="tabs" aria-label="Main">
        <a routerLink="/bookings" routerLinkActive="active">Bookings</a>
        <a routerLink="/team" routerLinkActive="active">Team</a>
      </nav>
      <div class="me">
        <span class="me-name">{{ api.user()?.name || api.user()?.email }}</span>
        <button class="btn btn-ghost btn-sm" (click)="api.signOut()">Sign out</button>
      </div>
    </header>
    <main class="page">
      <router-outlet />
    </main>
  `,
})
export class Shell {
  protected readonly api = inject(Api);
}
