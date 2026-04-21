import { ClipboardModule } from '@angular/cdk/clipboard';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NgxEchartsModule } from 'ngx-echarts';
import { NgxSkeletonLoaderModule } from 'ngx-skeleton-loader';
import { RouterModule } from '@angular/router';

import { SharedModule } from '../../shared/shared.module';
import { ActiveAlertsComponent } from './components/active-alerts.component';
import { DashboardAlertFeedComponent } from './components/dashboard-alert-feed.component';
import { HealthScorecardComponent } from './components/health-scorecard.component';
import { LiveLogPanelComponent } from './components/live-log-panel.component';
import { KpiCardComponent } from './components/kpi-card.component';
import { MetricDrillDownComponent } from './components/metric-drill-down.component';
import { TcNodeTableComponent } from './components/tc-node-table.component';
import { TimeseriesChartComponent } from './components/timeseries-chart.component';
import { UmQueueTableComponent } from './components/um-queue-table.component';
import { CounterAnimationDirective } from './directives/counter-animation.directive';
import { DashboardPageComponent } from './dashboard-page.component';
import { DashboardRoutingModule } from './dashboard-routing.module';

@NgModule({
  declarations: [
    DashboardPageComponent,
    KpiCardComponent,
    TimeseriesChartComponent,
    HealthScorecardComponent,
    TcNodeTableComponent,
    UmQueueTableComponent,
    ActiveAlertsComponent,
    DashboardAlertFeedComponent,
    LiveLogPanelComponent,
    MetricDrillDownComponent,
    CounterAnimationDirective,
  ],
  imports: [
    CommonModule,
    SharedModule,
    DashboardRoutingModule,
    RouterModule,
    ReactiveFormsModule,
    ClipboardModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    ScrollingModule,
    MatSlideToggleModule,
    MatBadgeModule,
    MatTableModule,
    MatSortModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    NgxEchartsModule.forRoot({ echarts: () => import('echarts') }),
    NgxSkeletonLoaderModule,
  ],
})
export class DashboardModule {}
