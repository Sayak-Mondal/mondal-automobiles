import { Component, computed, input } from '@angular/core';

/** 24×24 stroke icons. Each value is the `d` attribute of a single path. */
const ICONS = {
  phone:
    'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7v5l3 2',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  mail: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M3.5 6.5l8.5 6.5 8.5-6.5',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z M12 7a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  chat: 'M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 21l2-5.1a8.4 8.4 0 0 1-.9-3.9A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8z M8.5 11.5h.01 M12.5 11.5h.01 M16.5 11.5h.01',
  wrench:
    'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  droplet:
    'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z',
  disc: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M12 5.6v.01 M18.4 12h.01 M12 18.4v.01 M5.6 12h.01',
  steering:
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4z M12 14v7 M10 12l-6.8-1.6 M14 12l6.8-1.6',
  battery:
    'M6 7h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z M8 4v3 M16 4v3 M8 13.5h3 M13 13.5h3 M14.5 12v3',
  snowflake: 'M12 2v20 M3.4 7l17.2 10 M3.4 17l17.2-10 M9 3.8l3 2 3-2 M9 20.2l3-2 3 2',
  tyre: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9z M12 3v4.5 M12 16.5V21 M3 12h4.5 M16.5 12H21',
  brush:
    'M18.5 3.5l2 2-9 9-2-2z M9.5 12.5C7 12.5 5.5 14 5.5 16c0 1.6-1 2.8-2.5 3.5 1.2.7 2.6 1 4 1 2.8 0 4.5-2 4.5-4.5',
  scan: 'M3 5h18v12H3z M8 21h8 M12 17v4 M6 11h3l1.5-2.5 2 5 1.5-2.5h4',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
  car: 'M3 16v-3.5l2.2-5A2 2 0 0 1 7 6.3h9.6a2 2 0 0 1 1.7 1l2.2 4.2.5 1V16h-2 M5 16H3 M9 16h6 M4 12h16 M7 14a2 2 0 1 0 0 4a2 2 0 1 0 0-4z M17 14a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
  photo: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M8.5 8.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3z M21 15l-5-5-9 9',
  close: 'M6 6l12 12 M18 6L6 18',
  clipboard:
    'M9 3h6v3H9z M15 4.5h2a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h2 M9 14l2 2 4-4',
} as const;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  template: `<svg viewBox="0 0 24 24" focusable="false"><path [attr.d]="path()" /></svg>`,
  styles: `
    :host { display: inline-flex; width: 1em; height: 1em; flex: none; }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.7;
          stroke-linecap: round; stroke-linejoin: round; }
  `,
  host: { 'aria-hidden': 'true' },
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => ICONS[this.name()]);
}
