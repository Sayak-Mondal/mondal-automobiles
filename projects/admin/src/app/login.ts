import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from './api';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <main class="login">
      <div class="login-card">
        <div class="brand brand-lg">
          <span class="brand-mark">MA</span>
          <span><strong>Mondal</strong><small>Automobiles · Admin</small></span>
        </div>

        @if (step() === 'email') {
          <h1>Sign in</h1>
          <p class="muted">Enter your email. We'll send you a 6-digit code.</p>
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
      await this.api.verify(this.email.trim(), this.code);
      await this.router.navigate(['/bookings']);
    });
  }

  protected back() {
    this.error.set('');
    this.step.set('email');
  }

  private async run(action: () => Promise<void>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
