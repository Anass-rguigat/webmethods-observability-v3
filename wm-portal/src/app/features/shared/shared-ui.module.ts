import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { EmptyStateComponent } from './empty-state/empty-state.component';
import { LoadingSpinnerComponent } from './loading-spinner/loading-spinner.component';
import { MetricCardComponent } from './metric-card/metric-card.component';
import { StatusBadgeComponent } from './status-badge/status-badge.component';
import { TimeRangePickerComponent } from './time-range-picker/time-range-picker.component';

@NgModule({
  declarations: [
    MetricCardComponent,
    StatusBadgeComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    TimeRangePickerComponent,
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  exports: [
    MetricCardComponent,
    StatusBadgeComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    TimeRangePickerComponent,
  ],
})
export class SharedUiModule {}
