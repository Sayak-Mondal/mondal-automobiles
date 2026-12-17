import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, type Job, type JobNote, type Status, type VendorStatus } from '../api';
import { VENDOR_STATUS_LABELS, firstName, prettyPhone, when, whatsAppLink } from '../format';

/** The three steps a vendor moves a job through. */
const STEPS = ['Not started', 'In progress', 'Completed'];
const stepOf = (status: Status): number => (status === 'completed' ? 2 : status === 'in_progress' ? 1 : 0);

@Component({
  selector: 'app-vendor-job',
  imports: [FormsModule, RouterLink],
  template: `
    <a class="back" routerLink="/jobs">← My jobs</a>

    @if (error()) {
      <p class="alert" role="alert">{{ error() }}</p>
    }

    @if (job(); as j) {
      <section class="panel">
        <div class="booking-top">
          <span class="status status-{{ j.status }}">{{ labels[j.status] }}</span>
          <span class="muted small">{{ j.ref }}</span>
        </div>
        <h1 class="detail-name">{{ j.service }}</h1>
        <dl class="facts">
          <div><dt>Customer</dt><dd>{{ j.name }}</dd></div>
          <div><dt>Car</dt><dd>{{ j.vehicle }}</dd></div>
          <div><dt>Phone</dt><dd>{{ prettyPhone(j.phone) }}</dd></div>
          <div><dt>Requested</dt><dd>{{ when(j.createdAt) }}</dd></div>
        </dl>
        <div class="booking-actions">
          <a class="btn btn-call" [href]="'tel:' + j.phone">Call {{ firstName(j.name) }}</a>
          <a class="btn btn-wa" [href]="whatsAppLink(j.phone, j.name, j.service)" target="_blank" rel="noopener">WhatsApp</a>
        </div>
      </section>

      <section class="panel">
        <h2>Progress</h2>
        @if (j.status === 'cancelled') {
          <p class="muted">Mondal Automobiles cancelled this job, so there is nothing more to do.</p>
        } @else {
          <ol class="steps" aria-label="Job progress">
            @for (s of steps; track s; let i = $index) {
              <li [class.reached]="i <= step()" [attr.aria-current]="i === step() ? 'step' : null">{{ s }}</li>
            }
          </ol>
          @switch (j.status) {
            @case ('completed') {
              <p class="done-line">Job completed <span class="muted small">· {{ when(j.updatedAt) }}</span></p>
              <button class="btn btn-ghost btn-sm" (click)="setStatus('in_progress')" [disabled]="saving()">Reopen job</button>
            }
            @case ('in_progress') {
              <p class="muted">When the work is finished, mark it completed so Mondal Automobiles knows.</p>
              <button class="btn btn-primary btn-block btn-lg" (click)="setStatus('completed')" [disabled]="saving()">
                {{ saving() ? 'Saving…' : 'Mark as completed' }}
              </button>
              <button class="btn btn-ghost btn-block" (click)="setStatus('assigned')" [disabled]="saving()">Not started yet</button>
            }
            @default {
              <p class="muted">Tap <strong>Start job</strong> when you begin the work.</p>
              <button class="btn btn-primary btn-block btn-lg" (click)="setStatus('in_progress')" [disabled]="saving()">
                {{ saving() ? 'Saving…' : 'Start job' }}
              </button>
            }
          }
        }
      </section>

      <section class="panel">
        <h2>Notes for Mondal Automobiles</h2>
        @if (j.status !== 'cancelled') {
          <label class="field">
            <span class="sr-only">New note</span>
            <textarea rows="3" [(ngModel)]="note" maxlength="1000" placeholder="Work done, parts needed, anything the family should know…"></textarea>
          </label>
          <button class="btn btn-primary" (click)="addNote()" [disabled]="saving() || !note.trim()">Add note</button>
          @if (saved()) {
            <span class="saved" role="status">Sent</span>
          }
        }
        @if (notes().length) {
          <ol class="timeline notes-list">
            @for (n of notes(); track n.id) {
              <li>
                <strong>{{ n.text }}</strong>
                <span class="muted small">{{ when(n.createdAt) }}</span>
              </li>
            }
          </ol>
        } @else {
          <p class="muted small notes-empty">No notes yet. Mondal Automobiles sees every note you add here.</p>
        }
      </section>
    } @else if (!error()) {
      <p class="muted center">Loading…</p>
    }
  `,
})
export class JobDetail {
  private readonly api = inject(Api);
  readonly id = input.required<string>();

  protected readonly labels = VENDOR_STATUS_LABELS;
  protected readonly steps = STEPS;
  protected readonly when = when;
  protected readonly prettyPhone = prettyPhone;
  protected readonly whatsAppLink = whatsAppLink;
  protected readonly firstName = firstName;

  protected readonly job = signal<Job | null>(null);
  protected readonly notes = signal<JobNote[]>([]);
  protected readonly step = computed(() => stepOf(this.job()?.status ?? 'assigned'));
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal('');
  protected note = '';

  constructor() {
    effect(() => void this.load(Number(this.id())));
  }

  private async load(id: number) {
    this.error.set('');
    try {
      const res = await this.api.job(id);
      this.job.set(res.job);
      this.notes.set(res.notes);
    } catch (err) {
      this.error.set((err as Error).message);
    }
  }

  protected setStatus(status: VendorStatus) {
    void this.save({ status });
  }

  protected async addNote() {
    if (await this.save({ note: this.note.trim() })) {
      this.note = '';
      this.saved.set(true);
      setTimeout(() => this.saved.set(false), 2000);
    }
  }

  private async save(changes: Parameters<Api['updateJob']>[1]): Promise<boolean> {
    this.saving.set(true);
    this.error.set('');
    try {
      const res = await this.api.updateJob(this.job()!.id, changes);
      this.job.set(res.job);
      this.notes.set(res.notes);
      return true;
    } catch (err) {
      this.error.set((err as Error).message);
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
