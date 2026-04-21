import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';

import { LiveStreamState } from '../../services/logs-stream.service';

@Component({
  selector: 'app-live-stream-bar',
  templateUrl: './live-stream-bar.component.html',
  styleUrl: './live-stream-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LiveStreamBarComponent {
  @Input({ required: true }) state!: LiveStreamState;
  @Input() showScrollLatest = false;

  @Output() toggleLive = new EventEmitter<void>();
  @Output() scrollToLatest = new EventEmitter<void>();
}
