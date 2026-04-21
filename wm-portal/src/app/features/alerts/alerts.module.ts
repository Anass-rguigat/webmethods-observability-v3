import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SharedModule } from '../../shared/shared.module';
import { AlertsRoutingModule } from './alerts-routing.module';
import { AlertsPageComponent } from './pages/alerts-page.component';

@NgModule({
  imports: [CommonModule, SharedModule, AlertsRoutingModule, AlertsPageComponent],
})
export class AlertsModule {}
