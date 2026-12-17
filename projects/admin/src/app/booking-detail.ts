import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, type Booking, type BookingEvent, type Status, type User } from './api';
import { STATUS_LABELS, STATUSES, prettyPhone, when, whatsAppLink } from './format';

@Component({
  selector: 'app-booking-detail',
  imports: [FormsModule, RouterLink],
  template: `
    <a class="back" routerLink="/bookings">← All bookings</a>

    @if (error()) {
      <p class="alert" role="alert">{{ error() }}</p>
    }

    @if (booking(); as b) {
      <section class="panel">
        <div class="booking-top">
          <span class="status status-{{ b.status }}">{{ labels[b.status] }}</span>
          <span class="muted small">{{ b.ref }}</span>
        </div>
        <h1 class="detail-name">{{ b.name }}</h1>
        <dl class="facts">
          <div><dt>Service</dt><dd>{{ b.service }}</dd></div>
          <div><dt>Car</dt><dd>{{ b.vehicle }}</dd></div>
          <div><dt>Phone</dt><dd>{{ prettyPhone(b.phone) }}</dd></div>
          <div><dt>Requested</dt><dd>{{ when(b.createdAt) }}</dd></div>
        </dl>
        <div class="booking-actions">
          <a class="btn btn-call" [href]="'tel:' + b.phone">Call</a>
          <a class="btn btn-wa" [href]="whatsAppLink(b.phone, b.name, b.service)" target="_blank" rel="noopener">WhatsApp</a>
        </div>
      </section>

      <section class="panel">
        <h2>Status</h2>
        <div class="status-picker">
          @for (s of statuses; track s) {
            <button class="status-option status-{{ s }}" [class.selected]="b.status === s" [disabled]="saving() || (s === 'assigned' && !b.assignedTo)" (click)="setStatus(s)">
              {{ labels[s] }}
            </button>
          }
        </div>

        @if (vendors().length) {
          <label class="field">
            <span>Assigned vendor</span>
            <select [ngModel]="b.assignedTo?.id ?? null" (ngModelChange)="assign($event)" [disabled]="saving()">
              <option [ngValue]="null">Not assigned</option>
              @for (v of vendors(); track v.id) {
                <option [ngValue]="v.id">{{ v.name || v.email }}</option>
              }
            </select>
          </label>
        } @else {
          <p class="muted small">Add vendors on the Team page to assign work to them.</p>
        }
      </section>

      <section class="panel">
        <h2>Notes</h2>
        <label class="field">
          <span class="sr-only">Notes</span>
          <textarea rows="4" [(ngModel)]="notes" placeholder="Price agreed, pick-up time, parts needed…" maxlength="2000"></textarea>
        </label>
        <button class="btn btn-primary" (click)="saveNotes()" [disabled]="saving() || notes === b.notes">{{ saving() ? 'Saving…' : 'Save notes' }}</button>
        @if (saved()) {
          <span class="saved" role="status">Saved</span>
        }
      </section>

      <section class="panel">
        <h2>History</h2>
        <ol class="timeline">
          @for (e of events(); track e.id) {
            <li>
              <strong>{{ describe(e) }}</strong>
              <span class="muted small">{{ when(e.createdAt) }}{{ e.actor ? ' · ' + e.actor : '' }}</span>
            </li>
          }
        </ol>
      </section>
    } @else if (!error()) {
      <p class="muted center">Loading…</p>
    }
  `,
})
export class BookingDetail {
  private readonly api = inject(Api);
  readonly id = input.required<string>();

  protected readonly labels = STATUS_LABELS;
  protected readonly statuses = STATUSES;
  protected readonly when = when;
  protected readonly prettyPhone = prettyPhone;
  protected readonly whatsAppLink = whatsAppLink;

  protected readonly booking = signal<Booking | null>(null);
  protected readonly events = signal<BookingEvent[]>([]);
  private readonly users = signal<User[]>([]);
  protected readonly vendors = computed(() => this.users().filter((u) => u.role === 'vendor' && u.active));
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  protected notes = '';

  constructor() {
    effect(() => void this.load(Number(this.id())));
  }

  private async load(id: number) {
    this.error.set('');
    try {
      const [detail, team] = await Promise.all([this.api.booking(id), this.api.users()]);
      this.show(detail.booking, detail.events);
      this.users.set(team.users);
    } catch (err) {
      this.error.set((err as Error).message);
    }
  }

  private show(booking: Booking, events?: BookingEvent[]) {
    this.booking.set(booking);
    this.notes = booking.notes;
    if (events) this.events.set(events);
  }

  protected describe(e: BookingEvent): string {
    switch (e.type) {
      case 'created':
        return e.detail || 'Request received';
      case 'status': {
        const to = e.detail.split('→')[1]?.trim() as Status | undefined;
        return `Marked ${to ? STATUS_LABELS[to] ?? to : e.detail}`;
      }
      case 'note':
        return e.detail ? `Note: ${e.detail}` : 'Note cleared';
      default:
        return e.detail;
    }
  }

  protected setStatus(status: Status) {
    if (status !== this.booking()?.status) void this.save({ status });
  }

  protected assign(vendorId: number | null) {
    const b = this.booking()!;
    // Assigning a vendor moves a new or confirmed job to "Assigned"; unassigning moves it back to "Confirmed".
    if (vendorId && (b.status === 'new' || b.status === 'confirmed')) void this.save({ assignedTo: vendorId, status: 'assigned' });
    else if (!vendorId && b.status === 'assigned') void this.save({ assignedTo: null, status: 'confirmed' });
    else void this.save({ assignedTo: vendorId });
  }

  protected saveNotes() {
    void this.save({ notes: this.notes }, true);
  }

  private async save(changes: Parameters<Api['updateBooking']>[1], flash = false) {
    const id = this.booking()!.id;
    this.saving.set(true);
    this.error.set('');
    try {
      await this.api.updateBooking(id, changes);
      const detail = await this.api.booking(id);
      this.show(detail.booking, detail.events);
      if (flash) {
        this.saved.set(true);
        setTimeout(() => this.saved.set(false), 2000);
      }
    } catch (err) {
      this.error.set((err as Error).message);
    } finally {
      this.saving.set(false);
    }
  }
}
