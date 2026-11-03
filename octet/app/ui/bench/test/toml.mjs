// Enough TOML to read a lab file: the keys, tables and values the lab format
// uses and no more. The app reads labs through `read_lab` in Rust; this is
// only so the lab tests can run under plain node.
//
// It knows: comments, `key = value`, `[[table]]` arrays, strings (plain and
// """triple"""), integers, floats, booleans, arrays, and inline tables.

const esc = { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\' };

function unescape(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && i + 1 < s.length) {
      const c = s[++i];
      out += c in esc ? esc[c] : '\\' + c;
    } else out += s[i];
  }
  return out;
}

// Reads one value starting at `i`. Returns [value, next index].
function value(src, i) {
  const ws = () => { while (i < src.length && /[\s]/.test(src[i])) i++; };
  ws();
  if (src.startsWith('"""', i)) {
    const end = src.indexOf('"""', i + 3);
    if (end < 0) throw new Error('unterminated """ string');
    let text = src.slice(i + 3, end);
    if (text.startsWith('\n')) text = text.slice(1); // a newline right after """ is dropped
    return [unescape(text), end + 3];
  }
  if (src[i] === '"' || src[i] === "'") {
    const q = src[i];
    let j = i + 1, out = '';
    while (j < src.length && src[j] !== q) {
      if (q === '"' && src[j] === '\\') { out += src[j] + src[j + 1]; j += 2; } else out += src[j++];
    }
    if (src[j] !== q) throw new Error('unterminated string');
    return [q === '"' ? unescape(out) : out, j + 1];
  }
  if (src[i] === '[') {
    const arr = [];
    i++;
    for (;;) {
      ws();
      while (src[i] === '#') { while (i < src.length && src[i] !== '\n') i++; ws(); }
      if (src[i] === ']') return [arr, i + 1];
      const [v, n] = value(src, i);
      arr.push(v); i = n; ws();
      if (src[i] === ',') i++;
      else if (src[i] !== ']') throw new Error(`expected , or ] in array near "${src.slice(i, i + 20)}"`);
    }
  }
  if (src[i] === '{') {
    const obj = {};
    i++;
    for (;;) {
      ws();
      if (src[i] === '}') return [obj, i + 1];
      const m = /^([A-Za-z0-9_."-]+)\s*=\s*/.exec(src.slice(i));
      if (!m) throw new Error(`expected a key in table near "${src.slice(i, i + 20)}"`);
      const key = m[1].replace(/^"|"$/g, '');
      const [v, n] = value(src, i + m[0].length);
      obj[key] = v; i = n; ws();
      if (src[i] === ',') i++;
      else if (src[i] !== '}') throw new Error(`expected , or } in table near "${src.slice(i, i + 20)}"`);
    }
  }
  const m = /^(true|false|[+-]?[0-9][0-9_]*\.[0-9_]+|[+-]?[0-9][0-9_]*)/.exec(src.slice(i));
  if (!m) throw new Error(`value expected near "${src.slice(i, i + 20)}"`);
  const t = m[1];
  const v = t === 'true' ? true : t === 'false' ? false : Number(t.replace(/_/g, ''));
  return [v, i + t.length];
}

/** A lab file's TOML as a plain object. `[[x]]` tables become `x` arrays. */
export function parseToml(src) {
  const root = {};
  let table = root, i = 0;
  const nl = () => { while (i < src.length && src[i] !== '\n') i++; };
  while (i < src.length) {
    const c = src[i];
    if (c === '#') { nl(); continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith('[[', i)) {
      const end = src.indexOf(']]', i);
      if (end < 0) throw new Error('unterminated [[table]]');
      const name = src.slice(i + 2, end).trim();
      (root[name] ||= []).push((table = {}));
      i = end + 2;
      continue;
    }
    if (c === '[') throw new Error('lab files use only [[table]] sections');
    const m = /^([A-Za-z0-9_."-]+)\s*=\s*/.exec(src.slice(i));
    if (!m) throw new Error(`expected a key near "${src.slice(i, i + 20)}"`);
    const [v, n] = value(src, i + m[0].length);
    table[m[1].replace(/^"|"$/g, '')] = v;
    i = n;
  }
  return root;
}

/** A lab file as the bench engine takes it: devices, cables, tasks. */
export function labFromToml(src) {
  const t = parseToml(src);
  return {
    id: t.id, title: t.title, summary: t.summary ?? '', booted: t.booted ?? false,
    tips: t.tips, devices: t.device ?? [], cables: t.cable ?? [], tasks: t.task ?? [],
  };
}
