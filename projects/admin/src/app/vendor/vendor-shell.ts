import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Api } from '../api';

@Component({
  selector: 'app-vendor-shell',
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/jobs">
        <span class="brand-mark">MA</span>
        <span><strong>Mondal</strong><small>Vendor portal</small></span>
      </a>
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
export class VendorShell {
  protected readonly api = inject(Api);
}
