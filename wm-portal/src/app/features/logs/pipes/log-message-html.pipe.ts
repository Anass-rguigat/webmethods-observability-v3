import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { buildLogMessageHtml } from '../utils/log-message-html';

@Pipe({ name: 'wmLogMessageHtml' })
export class WmLogMessageHtmlPipe implements PipeTransform {
  constructor(private readonly sanitizer: DomSanitizer) {}

  transform(line: string, searchTerm: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(
      buildLogMessageHtml(line ?? '', searchTerm ?? ''),
    );
  }
}
