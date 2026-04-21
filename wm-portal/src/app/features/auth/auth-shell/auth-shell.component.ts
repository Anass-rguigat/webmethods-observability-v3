import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-auth-shell',
  template: `<router-outlet />`,
  styles: ``,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShellComponent {}
