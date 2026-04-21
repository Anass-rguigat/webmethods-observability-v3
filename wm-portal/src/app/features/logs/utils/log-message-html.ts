const ESC = String.fromCharCode(27);
const ANSI = new RegExp(
  `${ESC}\\[((?:\\d{1,4};)*\\d{1,4})m|${ESC}\\[m|${ESC}\\[0m`,
  'g',
);

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const FG: Record<number, string> = {
  30: '#000',
  31: '#b71c1c',
  32: '#2e7d32',
  33: '#f9a825',
  34: '#1565c0',
  35: '#6a1b9a',
  36: '#00838f',
  37: '#424242',
  90: '#9e9e9e',
  91: '#ef5350',
  92: '#66bb6a',
  93: '#ffee58',
  94: '#42a5f5',
  95: '#ab47bc',
  96: '#26c6da',
  97: '#eeeeee',
};

interface SgrState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  fg: string | undefined;
}

function emptySgr(): SgrState {
  return { bold: false, italic: false, underline: false, fg: undefined };
}

function applySgr(grp: string, st: SgrState): void {
  for (const c of grp.split(';')) {
    const n = Number(c);
    if (c === '' || Number.isNaN(n)) {
      continue;
    }
    if (n === 0) {
      st.bold = false;
      st.italic = false;
      st.underline = false;
      st.fg = undefined;
      continue;
    }
    if (n === 1) {
      st.bold = true;
    }
    if (n === 22) {
      st.bold = false;
    }
    if (n === 3) {
      st.italic = true;
    }
    if (n === 23) {
      st.italic = false;
    }
    if (n === 4) {
      st.underline = true;
    }
    if (n === 24) {
      st.underline = false;
    }
    if (n in FG) {
      st.fg = FG[n];
    }
  }
}

function sgrToCss(st: SgrState): string {
  const parts: string[] = [];
  if (st.bold) {
    parts.push('font-weight:700');
  }
  if (st.italic) {
    parts.push('font-style:italic');
  }
  if (st.underline) {
    parts.push('text-decoration:underline');
  }
  if (st.fg) {
    parts.push(`color:${st.fg}`);
  }
  return parts.join(';');
}

function wrapMark(escapedText: string, term: string): string {
  const t = term.trim();
  if (!t) {
    return escapedText;
  }
  const needle = escapeHtml(t);
  if (!needle) {
    return escapedText;
  }
  const lower = escapedText.toLowerCase();
  const nLower = needle.toLowerCase();
  let out = '';
  let i = 0;
  while (i < escapedText.length) {
    const idx = lower.indexOf(nLower, i);
    if (idx < 0) {
      out += escapedText.slice(i);
      break;
    }
    out += escapedText.slice(i, idx);
    out += `<mark class="wm-log-hit">${escapedText.slice(idx, idx + needle.length)}</mark>`;
    i = idx + needle.length;
  }
  return out;
}

/**
 * Safe HTML for log message: ANSI colors as spans, search term as <mark>.
 */
export function buildLogMessageHtml(line: string, searchTerm: string): string {
  const parts: string[] = [];
  let last = 0;
  const st = emptySgr();
  let m: RegExpExecArray | null;
  const currentStyle = () => sgrToCss(st);

  const flushText = (raw: string) => {
    if (!raw) {
      return;
    }
    const esc = escapeHtml(raw);
    const inner = wrapMark(esc, searchTerm);
    const css = currentStyle();
    if (css) {
      parts.push(`<span style="${css}">${inner}</span>`);
    } else {
      parts.push(inner);
    }
  };

  while ((m = ANSI.exec(line)) !== null) {
    flushText(line.slice(last, m.index));
    const grp = m[1];
    if (grp) {
      applySgr(grp, st);
    } else {
      Object.assign(st, emptySgr());
    }
    last = m.index + m[0].length;
  }
  flushText(line.slice(last));
  return parts.join('');
}
