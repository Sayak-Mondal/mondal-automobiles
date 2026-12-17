import { Component, inject, signal } from '@angular/core';
import { FormsModule, type NgForm } from '@angular/forms';
import { Api, type Role, type User } from './api';
import { prettyPhone } from './format';

@Component({
  selector: 'app-team',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <h1>Team</h1>
    </div>
    <p class="muted">People who can sign in. <strong>Admins</strong> see everything here. <strong>Vendors</strong> sign in at <a href="https://vendor.mondalautomobiles.com" target="_blank" rel="noopener">vendor.mondalautomobiles.com</a> and see only the jobs assigned to them.</p>

    @if (error()) {
      <p class="alert" role="alert">{{ error() }}</p>
    }

    <ul class="people">
      @for (u of users(); track u.id) {
        <li class="person-row" [class.inactive]="!u.active">
          <div>
            <strong>{{ u.name || u.email }}</strong>
            <span class="muted small">{{ u.email }}{{ u.phone ? ' · ' + prettyPhone(u.phone) : '' }}</span>
          </div>
          <div class="person-tools">
            <span class="role role-{{ u.role }}">{{ u.role === 'admin' ? 'Admin' : 'Vendor' }}</span>
            @if (u.id !== api.user()?.id) {
              <button class="btn btn-ghost btn-sm" (click)="toggle(u)" [disabled]="busy()">{{ u.active ? 'Remove access' : 'Restore access' }}</button>
            } @else {
              <span class="muted small">You</span>
            }
          </div>
        </li>
      }
    </ul>

    <section class="panel">
      <h2>Add a person</h2>
      <form #f="ngForm" (ngSubmit)="add(f)" class="form-grid">
        <label class="field"><span>Name</span><input name="name" ngModel required minlength="2" maxlength="80" autocomplete="off" /></label>
        <label class="field"><span>Email</span><input name="email" type="email" ngModel required email inputmode="email" autocomplete="off" /></label>
        <label class="field"><span>Phone (optional)</span><input name="phone" type="tel" ngModel inputmode="tel" autocomplete="off" /></label>
        <label class="field">
          <span>Role</span>
          <select name="role" [ngModel]="'vendor'" required>
            <option value="vendor">Vendor</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <button class="btn btn-primary" [disabled]="busy() || f.invalid">{{ busy() ? 'Adding…' : 'Add person' }}</button>
      </form>
      <p class="muted small">They sign in with this email and a code. Nothing is sent until they try to sign in.</p>
    </section>
  `,
})
export class Team {
  protected readonly api = inject(Api);
  protected readonly prettyPhone = prettyPhone;
  protected readonly users = signal<User[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.run(() => this.refresh());
  }

  private async refresh() {
    this.users.set((await this.api.users()).users);
  }

  protected add(form: NgForm) {
    const v = form.value as { name: string; email: string; phone: string; role: Role };
    void this.run(async () => {
      await this.api.addUser({ name: v.name.trim(), email: v.email.trim(), phone: (v.phone ?? '').trim(), role: v.role });
      form.resetForm({ role: 'vendor' });
      await this.refresh();
    });
  }

  protected toggle(u: User) {
    if (u.active && !confirm(`Remove access for ${u.name || u.email}? They will be signed out.`)) return;
    void this.run(async () => {
      await this.api.updateUser(u.id, { active: !u.active });
      await this.refresh();
    });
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
