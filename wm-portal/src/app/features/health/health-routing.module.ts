import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { HealthPageComponent } from './pages/health-page.component';

const routes: Routes = [{ path: '', component: HealthPageComponent }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class HealthRoutingModule {}
