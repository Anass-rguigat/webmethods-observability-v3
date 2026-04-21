import { ClipboardModule } from '@angular/cdk/clipboard';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NgxEchartsModule } from 'ngx-echarts';

import { LevelBadgeComponent } from '../../shared/components/level-badge/level-badge.component';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge/severity-badge.component';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { SourceBadgeComponent } from '../../shared/components/source-badge/source-badge.component';
import { CorrelationFlowComponent } from './components/correlation-flow/correlation-flow.component';
import { InsightsSidebarComponent } from './components/insights-sidebar/insights-sidebar.component';
import { LiveStreamBarComponent } from './components/live-stream-bar/live-stream-bar.component';
import { LogDetailPanelComponent } from './components/log-detail-panel/log-detail-panel.component';
import { LogHistogramComponent } from './components/log-histogram/log-histogram.component';
import { LogsTableComponent } from './components/logs-table/logs-table.component';
import { SearchBarComponent } from './components/search-bar/search-bar.component';
import { LogsExplorerRoutingModule } from './logs-explorer-routing.module';
import { LogsExplorerPageComponent } from './pages/logs-explorer.page';

@NgModule({
  declarations: [
    LogsExplorerPageComponent,
    SearchBarComponent,
    LogHistogramComponent,
    LogsTableComponent,
    LogDetailPanelComponent,
    CorrelationFlowComponent,
    InsightsSidebarComponent,
    LiveStreamBarComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    LogsExplorerRoutingModule,
    ClipboardModule,
    ScrollingModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatCheckboxModule,
    MatChipsModule,
    MatTabsModule,
    MatTooltipModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatBadgeModule,
    MatAutocompleteModule,
    NgxEchartsModule.forRoot({ echarts: () => import('echarts') }),
    LevelBadgeComponent,
    SourceBadgeComponent,
    SeverityBadgeComponent,
    SkeletonComponent,
  ],
})
export class LogsExplorerModule {}
