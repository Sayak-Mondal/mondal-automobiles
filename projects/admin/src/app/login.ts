import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from './api';
import { PORTAL, PORTAL_URLS, type Portal } from './portal';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <main class="login">
      <div class="login-card">
        <div class="brand brand-lg">
          <span class="brand-mark">MA</span>
          <span><strong>Mondal</strong><small>Automobiles · {{ portal === 'vendor' ? 'Vendors' : 'Admin' }}</small></span>
        </div>

        @if (step() === 'email') {
          <h1>{{ portal === 'vendor' ? 'Vendor sign in' : 'Sign in' }}</h1>
          <p class="muted">
            @if (portal === 'vendor') {
              Enter the email Mondal Automobiles added you with. We'll send you a 6-digit code.
            } @else {
              Enter your email. We'll send you a 6-digit code.
            }
          </p>
          <form (ngSubmit)="sendCode()">
            <label class="field">
              <span>Email</span>
              <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" inputmode="email" autofocus />
            </label>
            <button class="btn btn-primary btn-block" [disabled]="busy() || !email.trim()">{{ busy() ? 'Sending…' : 'Send code' }}</button>
          </form>
        } @else {
          <h1>Check your email</h1>
          <p class="muted">We sent a code to <strong>{{ email }}</strong>. It expires in 10 minutes.</p>
          <form (ngSubmit)="verify()">
            <label class="field">
              <span>6-digit code</span>
              <input class="code-input" name="code" [(ngModel)]="code" required inputmode="numeric" autocomplete="one-time-code" maxlength="7" pattern="[0-9 ]*" autofocus />
            </label>
            <button class="btn btn-primary btn-block" [disabled]="busy() || code.replace(' ', '').length !== 6">{{ busy() ? 'Checking…' : 'Sign in' }}</button>
            <button type="button" class="btn btn-ghost btn-block" (click)="back()">Use a different email</button>
          </form>
        }

        @if (error()) {
          <p class="alert" role="alert">{{ error() }}</p>
        }
        @if (wrongPortal(); as other) {
          <p class="alert" role="alert">
            This account is for the {{ other === 'admin' ? 'admin website' : 'vendor portal' }}.
            <a [href]="urls[other]">Sign in there instead</a>.
          </p>
        }
      </div>
    </main>
  `,
})
export class Login {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly step = signal<'email' | 'code'>('email');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  /** Set when someone signs in here with an account meant for the other portal. */
  protected readonly wrongPortal = signal<Portal | null>(null);
  protected readonly portal = PORTAL;
  protected readonly urls = PORTAL_URLS;
  protected email = '';
  protected code = '';

  protected async sendCode() {
    await this.run(async () => {
      await this.api.requestCode(this.email.trim());
      this.code = '';
      this.step.set('code');
    });
  }

  protected async verify() {
    await this.run(async () => {
      const user = await this.api.verify(this.email.trim(), this.code);
      if (user.role !== PORTAL) {
        await this.api.signOut();
        this.step.set('email');
        this.wrongPortal.set(user.role);
        return;
      }
      await this.router.navigate(['/']);
    });
  }

  protected back() {
    this.error.set('');
    this.step.set('email');
  }

  private async run(action: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    this.wrongPortal.set(null);
    try {
      await action();
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
