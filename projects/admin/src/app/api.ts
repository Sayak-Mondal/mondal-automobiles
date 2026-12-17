import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PORTAL } from './portal';

export type Role = 'admin' | 'vendor';
export type Status = 'new' | 'confirmed' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';

export interface User {
  id: number;
  email: string;
  name: string;
  phone: string;
  role: Role;
  active?: boolean;
  createdAt?: string;
}

export interface Booking {
  id: number;
  ref: string;
  name: string;
  phone: string;
  vehicle: string;
  service: string;
  status: Status;
  assignedTo: { id: number; name: string } | null;
  notes: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookingEvent {
  id: number;
  type: 'created' | 'status' | 'note' | 'assigned';
  detail: string;
  createdAt: string;
  actor: string | null;
}

export interface BookingList {
  bookings: Booking[];
  hasMore: boolean;
  counts: Record<Status, number>;
}

/** A booking as a vendor sees it: no admin notes or assignment details. */
export interface Job {
  id: number;
  ref: string;
  name: string;
  phone: string;
  vehicle: string;
  service: string;
  status: Status;
  createdAt: string;
  updatedAt: string;
}

export interface JobNote {
  id: number;
  text: string;
  createdAt: string;
}

export type VendorStatus = 'assigned' | 'in_progress' | 'completed';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// Kept apart per portal, so testing both on localhost never mixes the two sign-ins.
const TOKEN_KEY = `ma-${PORTAL}-token`;
const USER_KEY = `ma-${PORTAL}-user`;

/** Talks to the Mondal Automobiles API. The admin website and vendor portal are served from the same address, so paths are relative. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly router = inject(Router);
  private token = localStorage.getItem(TOKEN_KEY);
  readonly user = signal<User | null>(this.readStoredUser());
  readonly signedIn = computed(() => !!this.user());

  private readStoredUser(): User | null {
    try {
      return this.token ? (JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as User | null) : null;
    } catch {
      return null;
    }
  }

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
    let res: Response;
    try {
      res = await fetch(`/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new ApiError('No internet connection. Please check and try again.', 0);
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && this.token) {
      this.forget();
      void this.router.navigate(['/login']);
    }
    if (!res.ok) throw new ApiError(data.error ?? 'Something went wrong. Please try again.', res.status);
    return data as T;
  }

  requestCode(email: string) {
    return this.request<{ message: string }>('POST', '/auth/request-code', { email });
  }

  async verify(email: string, code: string) {
    const res = await this.request<{ token: string; user: User }>('POST', '/auth/verify', { email, code });
    this.token = res.token;
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    this.user.set(res.user);
    return res.user;
  }

  async signOut() {
    await this.request('POST', '/auth/logout').catch(() => undefined);
    this.forget();
    await this.router.navigate(['/login']);
  }

  private forget() {
    this.token = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.user.set(null);
  }

  bookings(params: { status?: string; q?: string; before?: number }) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, String(value));
    return this.request<BookingList>('GET', `/admin/bookings?${query}`);
  }

  booking(id: number) {
    return this.request<{ booking: Booking; events: BookingEvent[] }>('GET', `/admin/bookings/${id}`);
  }

  updateBooking(id: number, changes: { status?: Status; notes?: string; assignedTo?: number | null }) {
    return this.request<{ booking: Booking }>('PATCH', `/admin/bookings/${id}`, changes);
  }

  users() {
    return this.request<{ users: User[] }>('GET', '/admin/users');
  }

  addUser(user: { email: string; name: string; phone: string; role: Role }) {
    return this.request<{ user: User }>('POST', '/admin/users', user);
  }

  updateUser(id: number, changes: Partial<Pick<User, 'name' | 'phone' | 'role' | 'active'>>) {
    return this.request<{ user: User }>('PATCH', `/admin/users/${id}`, changes);
  }

  /* Vendor portal */

  jobs() {
    return this.request<{ open: Job[]; done: Job[] }>('GET', '/vendor/jobs');
  }

  job(id: number) {
    return this.request<{ job: Job; notes: JobNote[] }>('GET', `/vendor/jobs/${id}`);
  }

  updateJob(id: number, changes: { status?: VendorStatus; note?: string }) {
    return this.request<{ job: Job; notes: JobNote[] }>('PATCH', `/vendor/jobs/${id}`, changes);
  }
}
