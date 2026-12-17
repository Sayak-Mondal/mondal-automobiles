import { Component, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, type Booking, type Status } from './api';
import { STATUS_LABELS, STATUSES, prettyPhone, when, whatsAppLink } from './format';

@Component({
  selector: 'app-bookings',
  imports: [RouterLink],
  template: `
    <div class="page-head">
      <h1>Bookings</h1>
      <button class="btn btn-ghost btn-sm" (click)="load()" [disabled]="loading()">Refresh</button>
    </div>

    <div class="chips" role="tablist" aria-label="Filter by status">
      <button role="tab" class="chip" [class.active]="!status()" [attr.aria-selected]="!status()" (click)="filter('')">
        All <span>{{ total() }}</span>
      </button>
      @for (s of statuses; track s) {
        <button role="tab" class="chip" [class.active]="status() === s" [attr.aria-selected]="status() === s" (click)="filter(s)">
          {{ labels[s] }} <span>{{ counts()[s] ?? 0 }}</span>
        </button>
      }
    </div>

    <form class="search" (submit)="search($event, query.value)">
      <input #query type="search" name="q" [value]="q() ?? ''" placeholder="Search name, phone, car or reference" enterkeyhint="search" />
    </form>

    @if (error()) {
      <p class="alert" role="alert">{{ error() }}</p>
    }

    <ul class="booking-list">
      @for (b of bookings(); track b.id) {
        <li class="booking-card">
          <a class="booking-main" [routerLink]="['/bookings', b.id]">
            <div class="booking-top">
              <span class="status status-{{ b.status }}">{{ labels[b.status] }}</span>
              <span class="muted small">{{ when(b.createdAt) }}</span>
            </div>
            <strong class="booking-name">{{ b.name }}</strong>
            <span class="booking-meta">{{ b.service }} · {{ b.vehicle }}</span>
            <span class="muted small">{{ prettyPhone(b.phone) }} · {{ b.ref }}@if (b.assignedTo) { · {{ b.assignedTo.name }} }</span>
          </a>
          <div class="booking-actions">
            <a class="btn btn-call" [href]="'tel:' + b.phone" [attr.aria-label]="'Call ' + b.name">Call</a>
            <a class="btn btn-wa" [href]="whatsAppLink(b.phone, b.name, b.service)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp ' + b.name">WhatsApp</a>
          </div>
        </li>
      } @empty {
        @if (!loading()) {
          <li class="empty">No bookings here{{ q() ? ' matching "' + q() + '"' : '' }}.</li>
        }
      }
    </ul>

    @if (loading()) {
      <p class="muted center">Loading…</p>
    } @else if (hasMore()) {
      <button class="btn btn-ghost btn-block" (click)="loadMore()">Show older bookings</button>
    }
  `,
})
export class Bookings {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  /** From the address bar (?status=new&q=...), so Back keeps the filter. */
  readonly status = input<Status | ''>();
  readonly q = input<string>();

  protected readonly labels = STATUS_LABELS;
  protected readonly statuses = STATUSES;
  protected readonly when = when;
  protected readonly prettyPhone = prettyPhone;
  protected readonly whatsAppLink = whatsAppLink;

  protected readonly bookings = signal<Booking[]>([]);
  protected readonly counts = signal<Partial<Record<Status, number>>>({});
  protected readonly total = signal(0);
  protected readonly hasMore = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  constructor() {
    effect(() => {
      this.status();
      this.q();
      void this.load();
    });
  }

  protected filter(status: Status | '') {
    void this.router.navigate([], { queryParams: { status: status || null }, queryParamsHandling: 'merge' });
  }

  protected search(event: Event, value: string) {
    event.preventDefault();
    void this.router.navigate([], { queryParams: { q: value.trim() || null }, queryParamsHandling: 'merge' });
  }

  async load(before?: number) {
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.bookings({ status: this.status() || undefined, q: this.q(), before });
      this.bookings.update((list) => (before ? [...list, ...res.bookings] : res.bookings));
      this.counts.set(res.counts);
      this.total.set(Object.values(res.counts).reduce((a, b) => a + b, 0));
      this.hasMore.set(res.hasMore);
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  protected loadMore() {
    const last = this.bookings().at(-1);
    if (last) void this.load(last.id);
  }
}
