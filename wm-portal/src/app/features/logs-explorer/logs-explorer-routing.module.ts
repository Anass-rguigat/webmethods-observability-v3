import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { LogsExplorerPageComponent } from './pages/logs-explorer.page';

const routes: Routes = [{ path: '', component: LogsExplorerPageComponent }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class LogsExplorerRoutingModule {}
