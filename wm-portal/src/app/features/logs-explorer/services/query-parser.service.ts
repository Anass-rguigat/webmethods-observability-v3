import { Injectable } from '@angular/core';

import { LogQuery } from '../models/log-query.model';

/**
 * Parses Datadog-style strings:
 * service:"OrderFlow" AND level:"ERROR"
 */
@Injectable({ providedIn: 'root' })
export class QueryParserService {
  parse(
    raw: string,
    chips: { sources: string[]; levels: string[] },
  ): LogQuery {
    const q: LogQuery = {
      raw: raw.trim(),
      tags: [],
      freeText: '',
      sources: [...chips.sources],
      levels: [...chips.levels],
    };

    if (!q.raw) {
      return q;
    }

    const parts = this.splitByAnd(q.raw);
    const free: string[] = [];

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) {
        continue;
      }

      const quoted = trimmed.match(
        /^([a-zA-Z_][\w]*)\s*:\s*"([^"]*)"\s*$/,
      );
      if (quoted) {
        this.applyKeyValue(q, quoted[1], quoted[2]);
        continue;
      }

      const unquoted = trimmed.match(/^([a-zA-Z_][\w]*)\s*:\s*(\S+)\s*$/);
      if (unquoted) {
        this.applyKeyValue(q, unquoted[1], unquoted[2]);
        continue;
      }

      const duration = trimmed.match(
        /^duration\s*:\s*(>|<|>=|<=)\s*(\d+)\s*$/i,
      );
      if (duration) {
        q.durationOp = duration[1] as LogQuery['durationOp'];
        q.minDuration = Number(duration[2]);
        continue;
      }

      free.push(trimmed);
    }

    q.freeText = free.join(' ').trim();
    return q;
  }

  private splitByAnd(input: string): string[] {
    const out: string[] = [];
    let cur = '';
    let inQuote = false;
    for (let i = 0; i < input.length; i++) {
      const c = input[i];
      if (c === '\\' && inQuote && input[i + 1]) {
        cur += c + input[++i];
        continue;
      }
      if (c === '"') {
        inQuote = !inQuote;
        cur += c;
        continue;
      }
      if (!inQuote && input.substring(i, i + 5).toLowerCase() === ' and ') {
        out.push(cur.trim());
        cur = '';
        i += 4;
        continue;
      }
      cur += c;
    }
    if (cur.trim()) {
      out.push(cur.trim());
    }
    return out;
  }

  private applyKeyValue(q: LogQuery, key: string, value: string): void {
    const k = key.toLowerCase();
    switch (k) {
      case 'service':
        if (value.includes('*') || value.includes('?')) {
          q.servicePattern = value;
          delete q.serviceName;
        } else {
          q.serviceName = value;
          delete q.servicePattern;
        }
        break;
      case 'level':
        q.level = value.toUpperCase();
        break;
      case 'env':
      case 'environment':
        q.environment = value;
        break;
      case 'correlationid':
      case 'correlation_id':
        q.correlationId = value;
        break;
      case 'tag':
        q.tags.push(value);
        break;
      default:
        q.freeText = [q.freeText, `${key}:${value}`].filter(Boolean).join(' ');
    }
  }

  /** Append filter token to existing raw query. */
  appendFilter(raw: string, key: string, value: string): string {
    const token = `${key}:"${value.replace(/"/g, '\\"')}"`;
    return raw.trim() ? `${raw.trim()} AND ${token}` : token;
  }
}
