import { Component, signal } from '@angular/core';

interface Service {
  icon: string;
  name: string;
  description: string;
  price: string;
}

@Component({
  selector: 'app-root',
  template: `
    <div class="topbar">
      <div class="container topbar-inner">
        <span>Trusted automobile care since 1978</span>
        <a [href]="'tel:' + phone" class="topbar-phone">
          <span class="call-icon">☎</span> Call Prabir Mondal <strong>{{ phoneDisplay }}</strong>
        </a>
      </div>
    </div>

    <header class="header">
      <div class="container nav">
        <a class="brand" href="#home" aria-label="Mondal Automobiles home" (click)="closeMenu()">
          <span class="brand-mark"><span>MA</span></span>
          <span class="brand-copy">
            <strong>MONDAL</strong>
            <small>AUTOMOBILES</small>
          </span>
        </a>

        <button class="menu-toggle" type="button" aria-label="Toggle navigation" [attr.aria-expanded]="menuOpen()" (click)="toggleMenu()">
          <span></span><span></span><span></span>
        </button>

        <nav class="nav-links" [class.open]="menuOpen()" aria-label="Main navigation">
          <a href="#home" (click)="closeMenu()">Home</a>
          <a href="#about" (click)="closeMenu()">Our Legacy</a>
          <a href="#services" (click)="closeMenu()">Services</a>
          <a href="#why-us" (click)="closeMenu()">Why Us</a>
          <a href="#contact" class="nav-cta" (click)="closeMenu()">Book a Service</a>
        </nav>
      </div>
    </header>

    <main>
      <section class="hero" id="home">
        <div class="hero-shade"></div>
        <div class="container hero-grid">
          <div class="hero-copy">
            <div class="eyebrow"><span></span> Serving generations since 1978</div>
            <h1>Care for every car.<br><em>Confidence for every road.</em></h1>
            <p class="hero-lead">From everyday hatchbacks to cherished classics, Mondal Automobiles brings trusted expertise, honest guidance and dependable workmanship to every job.</p>
            <div class="hero-actions">
              <a href="#contact" class="btn btn-primary">Schedule a Service <span>→</span></a>
              <a [href]="'tel:' + phone" class="btn btn-ghost"><span class="phone-symbol">☎</span> {{ phoneDisplay }}</a>
            </div>
            <div class="hero-proof">
              <div><strong>47+</strong><span>Years of expertise</span></div>
              <div><strong>12k+</strong><span>Vehicles serviced</span></div>
              <div><strong>4.9</strong><span>Customer rating</span></div>
            </div>
          </div>
          <aside class="owner-card">
            <span class="owner-kicker">Workshop owner</span>
            <strong>Prabir Mondal</strong>
            <a [href]="'tel:' + phone">{{ phoneDisplay }}</a>
          </aside>
        </div>
      </section>

      <section class="legacy" id="about">
        <div class="container legacy-grid">
          <div class="legacy-image">
            <div class="workshop-photo"><span>MONDAL<br>AUTOMOBILES</span></div>
            <div class="year-badge"><strong>1978</strong><span>Established</span></div>
          </div>
          <div class="legacy-copy">
            <div class="section-tag">Our Legacy</div>
            <h2>Built on trust.<br><em>Driven by passion.</em></h2>
            <p>Founded in 1978 by <strong>Prabir Mondal</strong>, Mondal Automobiles began as a neighbourhood workshop with a simple promise: diagnose honestly, repair responsibly and treat every vehicle like our own.</p>
            <p>Nearly five decades later, that promise still powers the workshop. Today, experienced hands and modern diagnostic tools work side by side to keep your car safe, reliable and ready for the road.</p>
            <div class="legacy-signature">
              <span class="signature-line"></span>
              <div><strong>Prabir Mondal</strong><small>Founder &amp; Proprietor</small></div>
            </div>
          </div>
        </div>
      </section>

      <section class="services" id="services">
        <div class="container">
          <div class="section-heading">
            <div>
              <div class="section-tag">What we do</div>
              <h2>Complete car care,<br><em>under one roof.</em></h2>
            </div>
            <p>Transparent assessments, skilled workmanship and services for modern vehicles as well as classic automobiles.</p>
          </div>

          <div class="service-grid">
            @for (service of services; track service.name) {
              <article class="service-card">
                <div class="service-icon">{{ service.icon }}</div>
                <h3>{{ service.name }}</h3>
                <p>{{ service.description }}</p>
                <div class="service-price"><span>Approx.</span><strong>{{ service.price }}</strong></div>
              </article>
            }
          </div>
          <p class="price-note">* Prices are indicative starting estimates and may vary by vehicle model, parts, condition and labour required. Final quote is shared after inspection.</p>
        </div>
      </section>

      <section class="why-us" id="why-us">
        <div class="container why-grid">
          <div class="why-copy">
            <div class="section-tag light">Why choose us</div>
            <h2>Old-school integrity.<br><em>Modern expertise.</em></h2>
            <p>We combine decades of hands-on experience with transparent communication and dependable service.</p>
          </div>
          <div class="feature-grid">
            <article><span>01</span><h3>Honest Advice</h3><p>Clear diagnosis and only the work your vehicle truly needs.</p></article>
            <article><span>02</span><h3>Experienced Hands</h3><p>Four decades of practical knowledge across mechanical systems.</p></article>
            <article><span>03</span><h3>Quality Parts</h3><p>Carefully selected components matched to your vehicle and budget.</p></article>
            <article><span>04</span><h3>Timely Updates</h3><p>Approval and status updates before and during the repair.</p></article>
          </div>
        </div>
      </section>

      <section class="testimonials">
        <div class="container">
          <div class="section-heading centered">
            <div><div class="section-tag">Customer stories</div><h2>Trusted mile after mile.</h2></div>
          </div>
          <div class="testimonial-grid">
            <article><div class="stars">★★★★★</div><blockquote>“They explained every issue clearly and returned my car exactly on time. The workmanship was excellent.”</blockquote><strong>— Rahul K.</strong></article>
            <article><div class="stars">★★★★★</div><blockquote>“A proper family garage. Fair pricing, careful work and real attention to detail.”</blockquote><strong>— Ananya S.</strong></article>
            <article><div class="stars">★★★★★</div><blockquote>“Mondal Automobiles restored my old Ambassador beautifully. They truly understand classic cars.”</blockquote><strong>— Debabrata M.</strong></article>
          </div>
        </div>
      </section>

      <section class="contact" id="contact">
        <div class="container contact-grid">
          <div class="contact-copy">
            <div class="section-tag light">Book an appointment</div>
            <h2>Let's get you<br><em>back on the road.</em></h2>
            <p>Tell us what your vehicle needs. The team will get back to you to confirm the appointment.</p>
            <div class="contact-details">
              <a [href]="'tel:' + phone"><span>☎</span><div><small>Call us</small><strong>{{ phoneDisplay }}</strong></div></a>
              <div><span>◷</span><div><small>Working hours</small><strong>Mon–Sat · 8:30 AM–7:00 PM</strong></div></div>
            </div>
          </div>

          <form class="booking-form" (submit)="submitBooking($event)">
            @if (submitted()) {
              <div class="success-message"><span>✓</span><div><strong>Request received</strong><p>Thank you! Please call us to confirm your booking.</p></div></div>
            }
            <div class="form-row">
              <label>Full name<input type="text" name="name" placeholder="Enter your name" required></label>
              <label>Phone number<input type="tel" name="phone" placeholder="Enter mobile number" required></label>
            </div>
            <label>Vehicle make &amp; model<input type="text" name="vehicle" placeholder="e.g. Maruti Swift 2021" required></label>
            <label>Service required
              <select name="service" required>
                <option value="">Select a service</option>
                @for (service of services; track service.name) { <option>{{ service.name }}</option> }
              </select>
            </label>
            <label>Preferred date<input type="date" name="date"></label>
            <button type="submit" class="btn btn-primary form-submit">Request Appointment <span>→</span></button>
          </form>
        </div>
      </section>
    </main>

    <footer>
      <div class="container footer-grid">
        <div>
          <a class="brand footer-brand" href="#home">
            <span class="brand-mark"><span>MA</span></span>
            <span class="brand-copy"><strong>MONDAL</strong><small>AUTOMOBILES</small></span>
          </a>
          <p>Reliable automobile care and genuine workmanship since 1978.</p>
        </div>
        <div><h3>Quick Links</h3><a href="#about">Our Legacy</a><a href="#services">Services</a><a href="#why-us">Why Us</a><a href="#contact">Contact</a></div>
        <div><h3>Get in Touch</h3><a [href]="'tel:' + phone">{{ phoneDisplay }}</a><p>Mon–Sat<br>8:30 AM–7:00 PM</p></div>
      </div>
      <div class="container footer-bottom"><span>© 2026 Mondal Automobiles. All rights reserved.</span><span>Est. 1978</span></div>
    </footer>
  `,
  styleUrl: './app.css'
})
export class App {
  protected readonly phone = '9143277059';
  protected readonly phoneDisplay = '+91 91432 77059';
  protected readonly menuOpen = signal(false);
  protected readonly submitted = signal(false);

  protected readonly services: Service[] = [
    { icon: '⚙', name: 'General Service', description: 'Complete inspection, fluid top-up and professional multipoint check.', price: '₹1,499 onwards' },
    { icon: '◉', name: 'Engine Oil Change', description: 'Premium engine oil and genuine-quality filter replacement.', price: '₹899 onwards' },
    { icon: '▦', name: 'Brake Repair', description: 'Brake pad, disc and drum inspection with precise servicing.', price: '₹1,299 onwards' },
    { icon: '↻', name: 'Wheel Alignment', description: 'Advanced alignment and balancing for a smoother, safer ride.', price: '₹799 onwards' },
    { icon: '▰', name: 'Battery Service', description: 'Battery health test, terminal cleaning and replacement support.', price: '₹499 onwards' },
    { icon: '❄', name: 'AC Repair', description: 'AC cooling diagnosis, gas refill and complete air-filter care.', price: '₹1,999 onwards' },
    { icon: '⌁', name: 'Tyre Replacement', description: 'Tyre inspection, fitting, balancing and puncture repair.', price: '₹400 onwards' },
    { icon: '◆', name: 'Dent & Paint', description: 'Panel repair, paint matching and premium finish restoration.', price: '₹2,499 onwards' },
    { icon: '▥', name: 'Diagnostic Scan', description: 'Computerized fault-code scan and expert fault diagnosis.', price: '₹699 onwards' },
    { icon: '↯', name: 'Emergency Repair', description: 'Priority assistance for breakdowns and urgent mechanical issues.', price: 'On request' },
    { icon: '♛', name: 'Classic Car Care', description: 'Period-sensitive restoration and maintenance for vintage vehicles.', price: 'Custom quote' },
    { icon: '✓', name: 'Pre-Purchase Inspection', description: 'Detailed mechanical, body and performance assessment before buying.', price: '₹1,499 onwards' }
  ];

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected submitBooking(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
  }
}
