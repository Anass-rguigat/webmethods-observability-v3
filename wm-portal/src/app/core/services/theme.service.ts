import { DOCUMENT } from '@angular/common';
import {
  Injectable,
  inject,
} from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const STORAGE_KEY = 'wm_theme';

/** Persists light/dark; applies `data-theme` on `<html>`. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);

  readonly isDark$ = new BehaviorSubject(false);

  constructor() {
    this.restore();
  }

  toggle(): void {
    this.applyTheme(!this.isDark$.value, true);
  }

  /** Apply theme; persist only when user explicitly chose (toggle). */
  private applyTheme(dark: boolean, persist: boolean): void {
    this.isDark$.next(dark);
    const root = this.doc.documentElement;
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (!persist) {
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      /* ignore quota */
    }
  }

  private restore(): void {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'dark') {
        this.applyTheme(true, true);
        return;
      }
      if (stored === 'light') {
        this.applyTheme(false, true);
        return;
      }
    } catch {
      /* fall through */
    }
    const dark =
      this.doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)')
        .matches ?? false;
    this.applyTheme(dark, false);
  }
}
