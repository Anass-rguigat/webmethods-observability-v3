import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NgxEchartsModule } from 'ngx-echarts';

import { SharedModule } from '../../shared/shared.module';
import { HealthRoutingModule } from './health-routing.module';
import { HealthPageComponent } from './pages/health-page.component';

@NgModule({
  declarations: [HealthPageComponent],
  imports: [
    CommonModule,
    SharedModule,
    HealthRoutingModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    NgxEchartsModule.forRoot({ echarts: () => import('echarts') }),
  ],
})
export class HealthModule {}
