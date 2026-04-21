import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';

import { SharedUiModule } from '../features/shared/shared-ui.module';
import { BytesPipe } from './pipes/bytes.pipe';
import { DurationPipe } from './pipes/duration.pipe';
import { RelTimePipe } from './pipes/reltime.pipe';

@NgModule({
  declarations: [DurationPipe, BytesPipe, RelTimePipe],
  imports: [CommonModule, SharedUiModule],
  exports: [CommonModule, SharedUiModule, DurationPipe, BytesPipe, RelTimePipe],
})
export class SharedModule {}
