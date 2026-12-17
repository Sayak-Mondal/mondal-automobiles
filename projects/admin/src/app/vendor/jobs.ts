import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, type Job } from '../api';
import { VENDOR_STATUS_LABELS, firstName, whenInline } from '../format';

@Component({
  selector: 'app-vendor-jobs',
  imports: [RouterLink],
  template: `
    <div class="page-head">
      <h1>My jobs</h1>
      <button class="btn btn-ghost btn-sm" (click)="load()" [disabled]="loading()">Refresh</button>
    </div>

    <div class="chips" role="tablist" aria-label="Show jobs">
      <button role="tab" class="chip" [class.active]="!showDone()" [attr.aria-selected]="!showDone()" (click)="show('')">
        To do <span>{{ open().length }}</span>
      </button>
      <button role="tab" class="chip" [class.active]="showDone()" [attr.aria-selected]="showDone()" (click)="show('done')">
        Done <span>{{ done().length }}</span>
      </button>
    </div>

    @if (error()) {
      <p class="alert" role="alert">{{ error() }}</p>
    }

    <ul class="booking-list">
      @for (j of shown(); track j.id) {
        <li class="booking-card">
          <a class="booking-main" [routerLink]="['/jobs', j.id]">
            <div class="booking-top">
              <span class="status status-{{ j.status }}">{{ labels[j.status] }}</span>
              <span class="muted small">{{ j.ref }}</span>
            </div>
            <strong class="booking-name">{{ j.service }}</strong>
            <span class="booking-meta">{{ j.vehicle }} · {{ j.name }}</span>
            <span class="muted small">Updated {{ whenInline(j.updatedAt) }}</span>
          </a>
          @if (!showDone()) {
            <div class="booking-actions">
              <a class="btn btn-call" [href]="'tel:' + j.phone">Call {{ firstName(j.name) }}</a>
              <a class="btn btn-ghost" [routerLink]="['/jobs', j.id]">Open job</a>
            </div>
          }
        </li>
      } @empty {
        @if (loaded()) {
          <li class="empty">
            @if (showDone()) {
              Jobs you finish will appear here.
            } @else {
              No jobs to do right now. When Mondal Automobiles gives you a job, it appears here and we email you.
            }
          </li>
        }
      }
    </ul>

    @if (loading() && !loaded()) {
      <p class="muted center">Loading…</p>
    }
  `,
})
export class Jobs {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  /** From the address bar (?view=done), so Back returns to the same list. */
  readonly view = input<string>();
  protected readonly showDone = computed(() => this.view() === 'done');

  protected readonly labels = VENDOR_STATUS_LABELS;
  protected readonly whenInline = whenInline;
  protected readonly firstName = firstName;

  protected readonly open = signal<Job[]>([]);
  protected readonly done = signal<Job[]>([]);
  protected readonly shown = computed(() => (this.showDone() ? this.done() : this.open()));
  protected readonly loading = signal(false);
  protected readonly loaded = signal(false);
  protected readonly error = signal('');

  constructor() {
    void this.load();
    // New jobs can arrive while the phone is in a pocket: refresh whenever the portal comes back into view.
    const onVisible = () => document.visibilityState === 'visible' && void this.load();
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', onVisible));
  }

  protected show(view: '' | 'done') {
    void this.router.navigate([], { queryParams: { view: view || null } });
  }

  async load() {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.jobs();
      this.open.set(res.open);
      this.done.set(res.done);
      this.loaded.set(true);
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.loading.set(false);
    }
  }
}
