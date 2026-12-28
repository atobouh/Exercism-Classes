// Octet's interface. Every piece of data comes from the Rust side through
// `api(command, args)`: Tauri's invoke in the desktop app, or HTTP when the
// dev server runs it in a browser.
(() => {
  const lb = document.getElementById('lb');
  const $ = s => lb.querySelector(s), $$ = s => [...lb.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const api = async (cmd, args = {}) => {
    if (window.__TAURI__) return window.__TAURI__.core.invoke('api', { cmd, args });
    const r = await fetch('/api/' + cmd, { method: 'POST', body: JSON.stringify(args) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'request failed');
    return j;
  };
  const safe = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(String(e.message || e)); } };

  let tT;
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.remove('hide'); clearTimeout(tT); tT = setTimeout(() => t.classList.add('hide'), 2800); };

  /* ---------- theme ---------- */
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const setTheme = t => { lb.dataset.theme = t; $('#bench').setAttribute('theme', t); $$('.theme button').forEach(b => b.setAttribute('aria-pressed', b.dataset.th === t)); store.set('octet-theme', t); };
  setTheme(store.get('octet-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $$('.theme button').forEach(b => b.addEventListener('click', () => setTheme(b.dataset.th)));

  /* ---------- library data ---------- */
  let LIB = null, cur = 'library', PAGE = null;
  const SHORT = { itn: 'Networks', srwe: 'Switching', ensa: 'Enterprise', field: 'Field Guide', netprog: 'Programming' };
  const COL_ICON = {
    commands: '<path d="M3.5 5l3 3-3 3M8.5 11.5h4"/>',
    wrong: '<circle cx="8" cy="8" r="5.5"/><path d="M8 5.2v3.3M8 10.8v.1"/>',
    diagrams: '<rect x="2.5" y="3" width="4" height="3.5" rx="1"/><rect x="9.5" y="9.5" width="4" height="3.5" rx="1"/><path d="M6.5 4.8h2.5v4.7"/>',
  };
  const findPage = id => {
    for (const b of LIB.books) for (const c of b.chapters) { const i = c.pages.findIndex(p => p.id === id); if (i >= 0) return { book: b, chapter: c, index: i, page: c.pages[i] }; }
    return null;
  };
  const allPages = () => LIB.books.flatMap(b => b.chapters.flatMap(c => c.pages));

  const refresh = async () => { LIB = await api('library'); renderNav(); };
  const renderNav = () => {
    $('#dueN').textContent = LIB.due || '';
    $('#navBooks').innerHTML = LIB.books.map(b => `<button class="si" type="button" data-book="${b.id}"><span class="spn c-${esc(b.cloth)}"></span><span>${esc(b.yours ? b.title : SHORT[b.id] || b.short)}</span><span class="n">${b.pages ? `${b.read}/${b.pages}` : ''}</span></button>`).join('');
    $('#navCols').innerHTML = LIB.collections.map(c => `<button class="si" type="button" data-col="${c.id}"><svg viewBox="0 0 16 16" aria-hidden="true">${COL_ICON[c.id] || COL_ICON.commands}</svg><span>${esc(c.title)}</span><span class="n">${c.count}</span></button>`).join('');
    markNav();
  };
  const markNav = (key) => {
    $$('.side .si').forEach(b => {
      const on = (b.dataset.go && b.dataset.go === cur) || (key && (b.dataset.col === key || b.dataset.book === key));
      on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    });
  };
  const where = (...parts) => { $('#tbWhere').innerHTML = parts.filter(Boolean).map((p, i, a) => i === a.length - 1 ? `<b>${esc(p)}</b>` : `<span>${esc(p)}</span><span class="sep">/</span>`).join(''); };
  const show = (v, key) => {
    cur = v;
    if (v !== 'exam') stopExam();
    if (v !== 'reading' && lb.classList.contains('focus')) setFocus(false);
    if (v !== 'reading') lb.dispatchEvent(new Event('octet-leave'));
    if (v === 'library') where('Library');
    else if (v === 'review') where('Review');
    $$('.view').forEach(x => x.classList.toggle('on', x.dataset.view === v));
    markNav(key);
    hideSel();
    const a = document.activeElement; if (!lb.contains(a) || a.offsetParent === null) lb.focus({ preventScroll: true });
  };

  /* ---------- covers ---------- */
  const PAT = {
    rings: Array.from({ length: 7 }, (_, i) => `<circle cx="150" cy="96" r="${22 + i * 20}" fill="none" stroke="currentColor" stroke-opacity=".16"/>`).join(''),
    traces: Array.from({ length: 9 }, (_, i) => `<path d="M${-10 + i * 26} 0 V 70 L ${30 + i * 22} 150 V 300" fill="none" stroke="currentColor" stroke-opacity=".17"/>`).join(''),
    grid: Array.from({ length: 6 }, (_, i) => `<path d="M0 ${40 + i * 24} H 200" stroke="currentColor" stroke-opacity=".14"/><path d="M${30 + i * 30} 30 V 160" stroke="currentColor" stroke-opacity=".14"/>`).join('') + '<path d="M30 160 H 90 V 88 H 150 V 40 H 200" fill="none" stroke="currentColor" stroke-opacity=".38" stroke-width="1.6"/>',
    // Rows of bits, a few of them set.
    bits: Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => `<rect x="${36 + c * 17}" y="${128 + r * 17}" width="9" height="9" rx="1.5" fill="currentColor" fill-opacity="${(r * 7 + c * 3 + r * c) % 5 < 2 ? '.34' : '.1'}"/>`).join('')).join(''),
    waves: Array.from({ length: 9 }, (_, i) => `<path d="M-10 ${30 + i * 18} C 40 ${10 + i * 18}, 80 ${50 + i * 18}, 130 ${30 + i * 18} S 200 ${10 + i * 18}, 230 ${30 + i * 18}" fill="none" stroke="currentColor" stroke-opacity=".15"/>`).join(''),
    stripes: Array.from({ length: 4 }, (_, i) => `<rect x="0" y="${26 + i * 14}" width="200" height="${i === 1 ? 6 : 2}" fill="currentColor" fill-opacity=".18"/>`).join(''),
    dots: Array.from({ length: 9 }, (_, r) => Array.from({ length: 11 }, (_, c) => `<circle cx="${14 + c * 18 + (r % 2) * 9}" cy="${20 + r * 18}" r="1.7" fill="currentColor" fill-opacity=".2"/>`).join('')).join(''),
    plain: '',
  };
  const coverSVG = pattern => `<svg viewBox="0 0 200 292" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${PAT[pattern] || ''}</svg>`;
  const DIA = '<svg viewBox="0 0 200 70" aria-hidden="true"><line x1="44" y1="22" x2="84" y2="35"/><line x1="44" y1="50" x2="84" y2="37"/><line x1="122" y1="36" x2="156" y2="36" stroke-width="3"/><rect x="6" y="12" width="38" height="20" rx="4"/><rect x="6" y="40" width="38" height="20" rx="4"/><rect x="84" y="26" width="38" height="20" rx="4"/><rect x="156" y="26" width="38" height="20" rx="4"/></svg>';
  const piece = p => `<div class="blk">${p.kind === 'command' ? `<div class="bc">${esc(p.text)}</div>` : p.kind === 'note' ? `<div class="bm">${esc(p.text)}</div>` : p.kind === 'diagram' ? DIA : `<div class="bt">${esc(p.text)}</div>`}<span class="src">From ${esc(p.source)}</span></div>`;

  /* ---------- library view ---------- */
  const renderLibrary = () => {
    const ribbon = LIB.ribbon && findPage(LIB.ribbon.page);
    const firstPage = allPages()[0];
    const nextLab = allPages().find(p => p.lab && !p.passed);
    const bookState = b => {
      if (!b.pages) return ['Not written yet', 'Pages arrive as the roadmap grows'];
      if (b.read === b.pages) return ['Read', `${b.pages} pages`];
      if (ribbon && ribbon.book.id === b.id) return ['Reading', `Chapter ${ribbon.chapter.number} of ${b.chapters.length}`];
      return ['Not opened yet', `${b.pages} page${b.pages === 1 ? '' : 's'} so far`];
    };
    const shelf = LIB.books.map(b => {
      const [m, s] = bookState(b);
      return `<button class="book${b.pages ? '' : ' locked'}" type="button" data-book="${esc(b.id)}"><span class="cover c-${esc(b.cloth)}">${coverSVG(b.pattern)}${ribbon && ribbon.book.id === b.id ? '<span class="ribbon" aria-hidden="true"></span>' : ''}<span><span class="t">${esc(b.title)}</span><span class="v" style="display:block">${esc(b.short)}</span></span></span><span class="meta"><b>${m}</b><span>${s}</span></span></button>`;
    }).join('');
    const cont = ribbon
      ? `<div class="continue"><div><b>${esc(ribbon.page.title)}</b><span>${esc(ribbon.book.title)}, chapter ${ribbon.chapter.number}. The ribbon is where you stopped.</span></div><button class="btn pri" type="button" data-open="${esc(ribbon.page.id)}" data-block="${LIB.ribbon.block}">Continue reading <span class="k">Enter</span></button></div>`
      : firstPage ? `<div class="continue"><div><b>${esc(firstPage.title)}</b><span>${esc(firstPage.summary)}</span></div><button class="btn pri" type="button" data-open="${esc(firstPage.id)}">Start reading <span class="k">Enter</span></button></div>` : '';
    const lab = nextLab ? `<div class="continue"><div><b>${esc(nextLab.title)}</b><span>${esc(nextLab.summary)}</span></div><button class="btn line" type="button" data-lab="${esc(nextLab.lab)}">Open the lab</button></div>` : '';
    const recent = LIB.recent.length ? `<div class="lib-sec"><h2>Lately collected</h2><div class="blocks">${LIB.recent.map(piece).join('')}</div></div>` : `<div class="lib-sec"><h2>Lately collected</h2><p style="margin:0;color:var(--ink3)">Select any sentence while reading and press Collect. It lands here and in your collections.</p></div>`;
    $('#libIn').innerHTML = `<div class="lib-head"><h1>Your library</h1><p>${LIB.books.length === 4 ? 'Four' : LIB.books.length} books. The three courses read in order; the Field Guide fills in what they skip. The ribbon marks where you stopped.</p></div><div class="shelf">${shelf}</div>${cont}${lab}${recent}`;
    show('library');
  };

  const openBook = id => {
    const b = LIB.books.find(x => x.id === id); if (!b) return;
    $('#bookIn').innerHTML = `<div class="lib-head"><h1>${esc(b.title)}</h1><p>${esc(b.short)}. ${b.about ? esc(b.about) + ' ' : ''}${b.pages ? `${b.read} of ${b.pages} pages read.` : 'Its pages are being written.'}</p></div><div class="ch-list">${b.chapters.map(c => `<button class="ch" type="button" ${c.pages.length ? `data-open="${esc(c.pages[0].id)}"` : 'disabled'}><span>${c.number}</span>${esc(c.title)}<span>${c.pages.length ? `${c.pages.filter(p => p.read).length} of ${c.pages.length} read` : ''}</span></button>`).join('')}</div>`;
    show('book', id);
    where('Library', b.title);
  };

  /* ---------- reading ---------- */
  const inline = (text, marks) => {
    let h = esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\[([^\]]+)\]\(([a-z0-9-]+\/\d+\/[a-z0-9-]+)\)/g, '<a class="xref" href="#" data-open="$2">$1</a>');
    for (const m of marks) { const e = esc(m); if (e && h.includes(e)) h = h.replace(e, `<mark>${e}</mark>`); }
    return h;
  };
  const ago = t => { const d = Math.floor((Date.now() / 1000 - t) / 86400); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  const noteHTML = n => `<div class="mine" data-note="${n.id}"><textarea rows="1" aria-label="Your note">${esc(n.text)}</textarea><span class="when">Your note, ${ago(n.created)}${n.quote ? `, on "${esc(n.quote.length > 48 ? n.quote.slice(0, n.quote.lastIndexOf(' ', 48)) + '...' : n.quote)}"` : ''}</span></div>`;

  const openPage = safe(async (id, block) => {
    PAGE = await api('page', { id });
    window.OCTET_PAGE_ID = id;
    const loc = findPage(id);
    const { book, chapter, index } = loc;
    $('#chTitle').textContent = chapter.title;
    $('#chSub').textContent = `Chapter ${chapter.number} of ${book.title}`;
    $('#items').innerHTML = chapter.pages.map(p => `<button class="it${p.read || p.id === id ? '' : ' unread'}${p.lab ? ' lab-it' : ''}" type="button" ${p.lab ? `data-lab="${esc(p.lab)}"` : `data-open="${esc(p.id)}"`} aria-current="${p.id === id}"><b>${esc(p.title)}<i>${p.lab ? (p.passed ? 'passed' : 'open lab') : p.id === id ? 'reading' : p.read ? 'read' : 'not read'}</i></b><p>${esc(p.summary)}</p>${p.notes ? `<span class="yours">${p.notes} note${p.notes > 1 ? 's' : ''} of yours</span>` : ''}</button>`).join('');
    renderDoc(index, chapter.pages.length);
    show('reading');
    where(book.title, chapter.title, PAGE.page.meta.title);
    $('#edScroll').scrollTop = 0;
    if (block) { const el = $(`#course [data-b="${block}"]`); if (el) el.scrollIntoView({ block: 'center' }); }
    api('set_ribbon', { page: id, block: block || 0 }).catch(() => {});
    lb.dispatchEvent(new CustomEvent('octet-page', { detail: { id } }));
  });

  // A page's blocks as HTML. The reader also uses it for pages you haven't
  // opened, to make their audio ahead of time.
  const courseHTML = P => {
    const p = P.page, notesBy = {};
    P.notes.forEach(n => (notesBy[n.after_block] = notesBy[n.after_block] || []).push(n));
    return p.blocks.map((b, i) => {
      let h = '';
      if (b.type === 'text') h = `<p data-b="${i}">${inline(b.text, P.highlights.filter(x => x.block === i).map(x => x.text))}</p>`;
      else if (b.type === 'figure') h = `<div data-b="${i}" data-fig="${esc(b.id)}">${(window.OCTET_FIGURES[b.id] || { html: () => '' }).html()}</div>`;
      else if (b.type === 'lab') {
        const lp = allPages().find(x => x.lab === b.id);
        h = `<div class="lab-block" data-b="${i}"><div><b>${esc(lp ? lp.title : 'Lab')}</b><span>${lp && lp.passed ? 'Passed. Open it again any time.' : 'Opens on a live map of the network.'}</span></div><button class="btn pri" type="button" data-lab="${esc(b.id)}">Open the lab</button></div>`;
      }
      else h = window.OCTET_BLOCKS.render(b, i, { inline, answered: P.answered.includes(i) });
      return h + (notesBy[i] || []).map(noteHTML).join('');
    }).join('');
  };
  window.OCTET_APP = {
    pageHTML: async id => courseHTML(await api('page', { id })),
    // the pages after this one in its chapter, and the whole chapter
    nextPages: id => { const l = findPage(id); return l ? l.chapter.pages.slice(l.index + 1).filter(p => !p.lab).map(p => p.id) : []; },
    chapter: id => { const l = findPage(id); return l ? { title: l.chapter.title, pages: l.chapter.pages.filter(p => !p.lab).map(p => p.id) } : null; },
  };
  const renderDoc = (index, count) => {
    const p = PAGE.page;
    const blocks = courseHTML(PAGE);
    const links = PAGE.links.map(l => `<button class="chip" type="button" data-open="${esc(l.id)}">${esc(l.title)}</button>`).join('');
    const loc = findPage(p.id), next = loc.chapter.pages[index + 1];
    const nextBtn = next ? (next.lab ? `<button class="btn line" type="button" data-next="${esc(next.id)}" data-lab="${esc(next.lab)}">Next: ${esc(next.title)}</button>` : `<button class="btn line" type="button" data-next="${esc(next.id)}">Next page</button>`) : `<button class="btn line" type="button" data-done>Back to the library</button>`;
    $('#doc').innerHTML = `<h1>${esc(p.meta.title)}</h1><p class="sub">Page ${index + 1} of ${count} in this chapter.${PAGE.notes.length ? ` Your notes here: ${PAGE.notes.length}.` : ''}</p><div class="course" id="course">${blocks}</div>${links ? `<div class="linked"><h3>Linked pages</h3><div class="chips">${links}</div></div>` : ''}<div class="doc-foot"><span>${esc(loc.book.title)}, chapter ${loc.chapter.number}</span>${nextBtn}</div>`;
    $$('#course [data-fig]').forEach(el => { const f = window.OCTET_FIGURES[el.dataset.fig]; if (f) f.wire(el, reduce); });
    window.OCTET_BLOCKS.wire($('#course'), { api });
  };

  // Answer something in the text. Every answer becomes a review card.
  const said = (box, r) => {
    box.querySelector('.fb').textContent = `${r.correct ? 'Right.' : 'Not quite.'}${r.why ? ' ' + r.why : ''} It comes back ${r.next.toLowerCase()}.${r.correct ? '' : ' Saved to Things I got wrong.'}`;
    refresh();
  };
  lb.addEventListener('click', safe(async e => {
    const opt = e.target.closest('.ask .opt'), check = e.target.closest('.ask [data-check]');
    const knew = e.target.closest('.recall [data-knew]'), showR = e.target.closest('.recall [data-recall]');
    if (showR) { const r = showR.closest('.recall'); showR.hidden = true; r.querySelector('.back').hidden = false; return; }
    if (knew) {
      const box = knew.closest('.recall'), r = await api('answer', { page: PAGE.page.id, block: +box.dataset.q, knew: knew.dataset.knew === '1' });
      box.querySelectorAll('[data-knew]').forEach(o => { o.disabled = true; o.classList.toggle('ok', o === knew && r.correct); o.classList.toggle('no', o === knew && !r.correct); });
      return said(box, r);
    }
    if (!opt && !check) return;
    const ask = (opt || check).closest('.ask'), block = +ask.dataset.q, multi = +ask.dataset.multi || 0;
    if (opt && multi) {
      if (opt.disabled) return;
      opt.classList.toggle('picked');
      ask.querySelector('[data-check]').disabled = ask.querySelectorAll('.opt.picked').length !== multi;
      return;
    }
    const picked = multi ? [...ask.querySelectorAll('.opt.picked')].map(o => +o.dataset.c) : [+opt.dataset.c];
    const r = await api('answer', multi ? { page: PAGE.page.id, block, choices: picked } : { page: PAGE.page.id, block, choice: picked[0] });
    const right = [].concat(r.answer);
    ask.querySelectorAll('.opt').forEach(o => {
      const c = +o.dataset.c; o.disabled = true; o.classList.remove('ok', 'no', 'picked');
      if (right.includes(c)) o.classList.add('ok'); else if (picked.includes(c)) o.classList.add('no');
    });
    if (check) check.hidden = true;
    said(ask, r);
  }));
  lb.addEventListener('keydown', safe(async e => {
    const inp = e.target.closest && e.target.closest('.cmdq input');
    if (!inp || e.key !== 'Enter' || !inp.value.trim() || inp.disabled) return;
    e.preventDefault();
    const box = inp.closest('.cmdq'), r = await api('answer', { page: PAGE.page.id, block: +box.dataset.q, text: inp.value });
    inp.disabled = true; box.classList.add(r.correct ? 'good' : 'bad');
    if (!r.correct) box.querySelector('.fb').insertAdjacentHTML('beforebegin', `<p class="cmd-ans"><span>The command is</span> <code>${esc(r.answer)}</code></p>`);
    said(box, r);
  }));
  // Keep a block of device output in Show commands.
  lb.addEventListener('click', safe(async e => {
    const k = e.target.closest('[data-keep]'); if (!k) return;
    const b = PAGE.page.blocks[+k.dataset.keep];
    await api('collect', { collection: 'commands', kind: 'command', text: b.lines.join('\n'), source: PAGE.page.meta.title });
    k.textContent = 'Collected'; k.disabled = true; refresh();
  }));

  // Notes save when you leave them.
  lb.addEventListener('focusout', safe(async e => {
    const ta = e.target.closest('.mine textarea'); if (!ta) return;
    const box = ta.closest('.mine'), text = ta.value.trim();
    if (box.dataset.note) { await api('edit_note', { id: +box.dataset.note, text }); if (!text) box.remove(); }
    else if (text) { const n = await api('add_note', { page: PAGE.page.id, after_block: +box.dataset.after, quote: box.dataset.quote || '', text }); box.dataset.note = n.id; }
    else box.remove();
    refresh();
  }));

  /* selection: highlight, note, collect */
  const selbar = $('#selbar'), menu = $('#colMenu'), ed = $('.ed');
  let range = null, selBlock = null;
  const hideSel = () => { selbar.classList.remove('on'); menu.hidden = true; };
  ed.addEventListener('mouseup', e => {
    if (e.target.closest('.selbar, .collect-menu')) return;
    setTimeout(() => {
      const sel = window.getSelection();
      const p = sel.anchorNode && sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest('#course p[data-b]');
      if (!sel.rangeCount || sel.isCollapsed || !p || !p.contains(sel.focusNode)) return hideSel();
      range = sel.getRangeAt(0).cloneRange(); selBlock = +p.dataset.b;
      const r = range.getBoundingClientRect(), a = ed.getBoundingClientRect();
      selbar.style.left = (r.left + r.width / 2 - a.left) + 'px'; selbar.style.top = (r.top - a.top - 8) + 'px';
      selbar.classList.add('on'); menu.hidden = true;
    }, 0);
  });
  $('#edScroll').addEventListener('scroll', hideSel);
  selbar.addEventListener('click', safe(async e => {
    const b = e.target.closest('[data-act]'); if (!b || !range) return;
    const text = range.toString().trim(); if (!text) return hideSel();
    if (b.dataset.act === 'mark') {
      if (range.startContainer !== range.endContainer) { toast('Highlight within one sentence at a time.'); return hideSel(); }
      const m = document.createElement('mark'); range.surroundContents(m);
      window.getSelection().removeAllRanges(); hideSel();
      await api('highlight', { page: PAGE.page.id, block: selBlock, text });
    } else if (b.dataset.act === 'note') {
      window.getSelection().removeAllRanges(); hideSel();
      const p = $(`#course p[data-b="${selBlock}"]`);
      let after = p; while (after.nextElementSibling && after.nextElementSibling.classList.contains('mine')) after = after.nextElementSibling;
      const n = document.createElement('div'); n.className = 'mine'; n.dataset.after = selBlock; n.dataset.quote = text;
      n.innerHTML = `<textarea rows="1" aria-label="Your note" placeholder="In your own words"></textarea><span class="when">Your note, on "${esc(text.length > 48 ? text.slice(0, text.lastIndexOf(' ', 48)) + '...' : text)}"</span>`;
      after.after(n); n.querySelector('textarea').focus({ preventScroll: true });
    } else {
      const r = selbar.getBoundingClientRect(), a = ed.getBoundingClientRect();
      menu.innerHTML = LIB.collections.filter(c => c.id !== 'diagrams').map(c => `<button type="button" data-into="${c.id}">${esc(c.title)}<span>${c.count}</span></button>`).join('');
      menu.style.left = (r.left - a.left) + 'px'; menu.style.top = (r.bottom - a.top + 6) + 'px'; menu.hidden = false;
    }
  }));
  menu.addEventListener('click', safe(async e => {
    const b = e.target.closest('[data-into]'); if (!b || !range) return;
    const text = range.toString().trim(), into = b.dataset.into;
    await api('collect', { collection: into, kind: into === 'commands' ? 'command' : 'quote', text, source: PAGE.page.meta.title });
    window.getSelection().removeAllRanges(); hideSel();
    await refresh();
    toast(`Collected into ${LIB.collections.find(c => c.id === into).title}`);
  }));

  /* focus mode */
  const setFocus = on => {
    lb.classList.toggle('focus', on); $('#focusBtn').setAttribute('aria-pressed', on);
    const c = $('#course'); if (on && c && !c.querySelector('.cur') && c.children[0]) c.children[0].classList.add('cur');
  };
  $('#focusBtn').addEventListener('click', () => setFocus(!lb.classList.contains('focus')));
  lb.addEventListener('click', e => { const el = e.target.closest('#course > *'); if (!el) return; $$('#course > .cur').forEach(x => x.classList.remove('cur')); el.classList.add('cur'); });

  /* ---------- exam practice ---------- */
  // Reading a page and answering as you go is one thing; forty questions
  // against a clock is another, and it is the part people are unready for.
  // A sitting shows nothing until the end, then everything, wrong ones first.
  let EX = null, exClock = null;
  const COUNTS = [10, 20, 40];
  const mockCount = () => (+store.get('octet-mock-count') === 50 ? 50 : 100);
  const exCount = () => { const n = +(store.get('octet-exam-count') || 20); return COUNTS.includes(n) ? n : 20; };
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const markClass = (score, pass) => score == null ? '' : score >= pass ? ' pass' : ' fail';
  const when = t => {
    const days = Math.floor((Date.now() / 1000 - t) / 86400);
    return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  };

  const openExam = safe(async () => {
    stopExam();
    const [sets, hist] = await Promise.all([api('exam_sets'), api('exam_history', { limit: 8 })]);
    renderSets(sets, hist);
    show('exam');
    where('Exam practice');
  });

  const renderSets = (sets, hist) => {
    const pass = sets.pass, n = exCount();
    const row = (scope, no, title, questions, best, sittings) => {
      const enough = questions > 0;
      return `<button class="ex-row" type="button" data-sit="${esc(scope)}"${enough ? '' : ' disabled'}>
        <span class="no">${esc(no)}</span>
        <span class="ti">${esc(title)}</span>
        <span class="qn">${questions ? plural(questions, 'question') : 'nothing to ask yet'}</span>
        <span class="mark${markClass(best, pass)}${best == null ? ' none' : ''}">${best == null ? '' : best + '%'}</span>
      </button>`;
    };
    const m = mockCount(), mins = Math.round(m * sets.mockEach / 60);
    const mocks = sets.mocks.map(x => `<section class="ex-book ex-mock">
      <h2>${esc(x.exam)}<span class="ex-when">${esc(x.valid)}</span></h2>
      <div class="ex-doms">${x.domains.map(d => `<div class="ex-dom"><span class="ti">${esc(d.title)}</span><span class="wt">${d.weight}%</span>
        <span class="ex-meter" title="${d.right} right of ${d.questions}"><i style="width:${d.questions ? d.right / d.questions * 100 : 0}%"></i></span>
        <span class="qn">${d.right}/${d.questions}</span></div>`).join('')}</div>
      <div class="ex-go"><button class="btn pri" type="button" data-sit="${esc(x.scope)}">Sit mock: ${m} questions, ${mins} min</button>
        ${x.best == null ? '' : `<span class="mark${markClass(x.best, pass)}">best ${x.best}%</span>`}</div>
    </section>`).join('');
    const weak = sets.weak
      ? `<button class="btn line" type="button" data-sit="weak">Drill ${plural(Math.min(sets.weak, n), 'weak spot')}${sets.weak > n ? ` of ${sets.weak}` : ''}</button>`
      : '';
    const books = sets.books.map(b => `<section class="ex-book">
      <h2><span class="spn c-${esc(b.cloth)}"></span>${esc(b.title)}
        ${b.best == null ? '' : `<span class="mark${markClass(b.best, pass)} all">${b.best}%</span>`}</h2>
      ${row(b.scope, '', `The whole book`, b.questions, b.best, b.sittings)}
      ${b.chapters.map(c => row(c.scope, c.number, c.title, c.questions, c.best, c.sittings)).join('')}
    </section>`).join('');
    const past = hist.attempts.length
      ? `<section class="ex-past"><h2>Your sittings</h2><ol>${hist.attempts.map(a => `<li>
          <span class="mark${markClass(a.score, pass)}">${a.score}%</span>
          <span class="t">${esc(a.title)}</span>
          <span class="w">${a.correct}/${a.asked}${a.ran_out ? ' · ran out' : ''} · ${mmss(a.seconds)}</span>
          <span class="w">${esc(when(a.finished))}</span>
        </li>`).join('')}</ol></section>`
      : '';
    $('#examIn').className = 'exam-in';
    $('#examIn').innerHTML = `<div class="lib-head">
        <h1>Exam practice</h1>
        <p>Timed, with no feedback until you finish. Some questions show device output, some ask you to type the command. ${pass}% is a pass.</p>
      </div>
      <div class="ex-len"><span>Questions a sitting</span><div class="ex-seg" role="group" aria-label="Questions a sitting">${COUNTS.map(c => `<button type="button" data-count="${c}" aria-pressed="${c === n}">${c}</button>`).join('')}</div><span>${mmss(n * sets.each)} on the clock</span></div>
      ${weak ? `<div class="ex-go">${weak}<span class="ex-when">Questions you got wrong last time</span></div>` : ''}
      <div class="ex-len"><span>Mock exam size</span><div class="ex-seg" role="group" aria-label="Mock exam size">${sets.mockCounts.map(c => `<button type="button" data-mock="${c}" aria-pressed="${c === m}">${c}</button>`).join('')}</div><span>The bar under each domain is what you have right so far</span></div>
      ${mocks}
      ${books}${past}`;
  };

  const stopClock = () => { clearInterval(exClock); exClock = null; };
  /// Leaving the view abandons the sitting: a paused exam isn't an exam.
  const stopExam = () => { stopClock(); EX = null; };
  const startClock = () => {
    stopClock();
    exClock = setInterval(() => {
      if (!EX) return stopClock();
      EX.left--;
      const c = $('#exClock');
      if (c) { c.textContent = mmss(EX.left); c.classList.toggle('low', EX.left <= 60); }
      if (EX.left <= 0) { stopClock(); finishExam(true); }
    }, 1000);
  };

  const startExam = safe(async scope => {
    const paper = await api('exam_start', { scope, count: scope.startsWith('mock:') ? mockCount() : exCount() });
    EX = { ...paper, i: 0, picks: {}, texts: {}, left: paper.limit };
    renderSit();
    startClock();
  });

  const isAnswered = q => (q.kind === 'command' ? !!(EX.texts[q.card] || '').trim() : !!(EX.picks[q.card] || []).length);
  const exhibit = x => (x.exhibit ? `<pre class="ex-exhibit">${esc(x.exhibit.replace(/\n$/, ''))}</pre>` : '');
  const renderSit = () => {
    const q = EX.questions[EX.i], picked = EX.picks[q.card] || [];
    const last = EX.i === EX.questions.length - 1;
    const answered = EX.questions.filter(isAnswered).length;
    $('#examIn').className = 'exam-in sitting';
    $('#examIn').innerHTML = `<div class="ex-sit">
      <div class="ex-top">
        <span>${esc(EX.title)} · question ${EX.i + 1} of ${EX.questions.length}</span>
        <span class="clock${EX.left <= 60 ? ' low' : ''}" id="exClock">${mmss(EX.left)}</span>
      </div>
      <div class="ex-bar"><i style="width:${(EX.i / EX.questions.length) * 100}%"></i></div>
      <p class="ex-q">${esc(q.prompt)}</p>
      ${exhibit(q)}
      ${q.pick > 1 ? `<p class="ex-pick">Choose ${q.pick}.</p>` : ''}
      ${q.kind === 'command'
        ? `<label class="cmdline"><span class="pr">${esc(q.mode || '#')}</span><input id="exCmd" type="text" spellcheck="false" autocomplete="off" aria-label="Type the command" placeholder="Type it, then Enter" value="${esc(EX.texts[q.card] || '')}"></label>`
        : `<div class="ex-opts">${q.options.map((o, i) => `<button type="button" data-opt="${i}" aria-pressed="${picked.includes(i)}"><span class="k">${i + 1}</span><span>${esc(o)}</span></button>`).join('')}</div>`}
      <div class="ex-acts">
        <button class="btn ghost" type="button" data-leave="1">Stop</button>
        <span class="sp"></span>
        <span class="ex-pick">${answered} of ${EX.questions.length} answered</span>
        ${EX.i > 0 ? '<button class="btn line" type="button" data-step="-1">Back</button>' : ''}
        <button class="btn pri" type="button" data-step="1">${last ? 'Finish' : 'Next'} <span class="k">↵</span></button>
      </div>
    </div>`;
    // Re-rendering throws focus back to the document, and a sitting is meant
    // to be answerable from the keyboard, so take it back.
    ($('#exCmd') || lb).focus({ preventScroll: true });
  };
  $('#examIn').addEventListener('input', e => { if (EX && e.target.id === 'exCmd') EX.texts[EX.questions[EX.i].card] = e.target.value; });
  $('#examIn').addEventListener('keydown', e => { if (e.target.id === 'exCmd' && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); stepExam(1); } });

  const pickOpt = i => {
    const q = EX.questions[EX.i], had = EX.picks[q.card] || [];
    if (q.pick > 1) {
      const next = had.includes(i) ? had.filter(x => x !== i) : [...had, i];
      EX.picks[q.card] = next.slice(-q.pick).sort((a, b) => a - b);
    } else {
      EX.picks[q.card] = had.includes(i) ? [] : [i];
    }
    renderSit();
  };
  const stepExam = d => {
    if (d > 0 && EX.i === EX.questions.length - 1) return finishExam(false);
    EX.i = Math.min(EX.questions.length - 1, Math.max(0, EX.i + d));
    renderSit();
  };

  const finishExam = safe(async ranOut => {
    if (!EX) return;
    stopClock();
    const answers = EX.questions.map(q => ({ card: q.card, choices: EX.picks[q.card] || [], text: EX.texts[q.card] || '' }));
    const out = await api('exam_grade', { scope: EX.scope, seconds: Math.max(0, EX.limit - EX.left), ran_out: !!ranOut, answers });
    EX = null;
    renderResults(out);
    await refresh(); // the sitting fed the review pile
  });

  const renderResults = r => {
    const wrong = r.results.filter(x => !x.correct).length;
    const item = x => `<article class="ex-item ${x.correct ? 'good' : 'bad'}">
      <div class="hd"><span class="dot"></span>${x.correct ? 'Right' : (x.kind === 'command' ? x.typed : x.chosen.length) ? 'Wrong' : 'Not answered'}
        <a href="#" data-open="${esc(x.page)}">${esc(x.pageTitle)}</a></div>
      <p class="p">${esc(x.prompt)}</p>
      ${exhibit(x)}
      ${x.kind === 'command' ? `<ul><li class="right"><span class="m">✓</span><code>${esc(x.answer)}</code></li>${!x.correct && x.typed ? `<li class="chose wrong"><span class="m">✗</span><code>${esc(x.typed)}</code></li>` : ''}</ul>` : `<ul>${x.options.map((o, i) => {
        const right = x.answer.includes(i), chose = x.chosen.includes(i);
        const cls = right ? 'right' : chose ? 'chose wrong' : '';
        return `<li class="${cls}"><span class="m">${right ? '✓' : chose ? '✗' : ''}</span><span>${esc(o)}</span></li>`;
      }).join('')}</ul>`}
      ${x.why ? `<p class="why">${esc(x.why)}</p>` : ''}
    </article>`;
    $('#examIn').className = 'exam-in';
    $('#examIn').innerHTML = `<div class="ex-score">
        <b>${r.score}%</b>
        <span class="verdict ${r.passed ? 'pass' : 'fail'}">${r.passed ? 'Pass' : 'Not yet'}</span>
        <p>${r.correct} of ${r.asked} on ${esc(r.title)}${r.seconds ? `, in ${mmss(r.seconds)}` : ''}${r.ran_out ? ', and the clock ran out' : ''}. ${r.pass}% is a pass${r.best > r.score ? `; your best here is ${r.best}%` : ''}.</p>
      </div>
      <div class="ex-acts" style="justify-content:center">
        <button class="btn pri" type="button" data-sit="${esc(r.scope)}">Sit it again</button>
        <button class="btn line" type="button" data-go="exam">Other sets</button>
      </div>
      ${r.domains.length ? `<section class="ex-doms ex-book">${r.domains.map(d => `<div class="ex-dom"><span class="ti">${esc(d.title)}</span><span class="wt">${d.weight}%</span>
        <span class="ex-meter"><i style="width:${d.asked ? d.correct / d.asked * 100 : 0}%"></i></span><span class="qn">${d.correct}/${d.asked}</span></div>`).join('')}</section>` : ''}
      <section class="ex-res">
        <h2>${wrong ? `${plural(wrong, 'question')} to go back over` : 'Every question, for the record'}</h2>
        ${r.results.map(item).join('')}
      </section>`;
  };

  $('#examIn').addEventListener('click', e => {
    const mc = e.target.closest('[data-mock]');
    if (mc) { store.set('octet-mock-count', mc.dataset.mock); openExam(); return; }
    const c = e.target.closest('[data-count]');
    if (c) { store.set('octet-exam-count', c.dataset.count); openExam(); return; }
    const sit = e.target.closest('[data-sit]');
    if (sit) { startExam(sit.dataset.sit); return; }
    if (!EX) return;
    const o = e.target.closest('[data-opt]'); if (o) { pickOpt(+o.dataset.opt); return; }
    const st = e.target.closest('[data-step]'); if (st) { stepExam(+st.dataset.step); return; }
    if (e.target.closest('[data-leave]')) { stopExam(); openExam(); }
  });

  /* ---------- progress ---------- */
  const bar = (n, of, label) => `<span class="ex-meter" title="${label}"><i style="width:${of ? n / of * 100 : 0}%"></i></span><span class="qn">${n}/${of}</span>`;
  const openProgress = safe(async () => {
    await refresh();
    const [sets, hist] = await Promise.all([api('exam_sets'), api('exam_history', { limit: 8 })]);
    const books = LIB.books.map(b => {
      const pages = b.chapters.flatMap(c => c.pages), labs = pages.filter(p => p.lab);
      return { b, read: pages.filter(p => p.read).length, pages: pages.length, passed: labs.filter(p => p.passed).length, labs: labs.length };
    });
    const sum = k => books.reduce((n, x) => n + x[k], 0);
    const next = LIB.books.flatMap(b => b.chapters.flatMap(c => c.pages)).find(p => !p.read);
    const row = (title, n, of, label) => `<div class="ex-dom"><span class="ti">${esc(title)}</span><span class="wt"></span>${bar(n, of, label)}</div>`;
    const block = (title, rows) => `<section class="ex-book"><h2>${esc(title)}</h2><div class="ex-doms">${rows}</div></section>`;
    $('#progressIn').innerHTML = `<div class="lib-head"><h1>Progress</h1>
        <p>${sum('read')} of ${sum('pages')} pages read, ${sum('passed')} of ${sum('labs')} labs passed${LIB.due ? `, ${plural(LIB.due, 'card')} due for review` : ''}${sets.weak ? `, ${plural(sets.weak, 'weak spot')}` : ''}.</p></div>
      ${next ? `<div class="ex-go"><button class="btn pri" type="button" data-open="${esc(next.id)}">Continue: ${esc(next.title)}</button></div>` : ''}
      ${block('Pages read', books.map(x => row(x.b.title, x.read, x.pages, 'pages read')).join(''))}
      ${block('Labs passed', books.filter(x => x.labs).map(x => row(x.b.title, x.passed, x.labs, 'labs passed')).join(''))}
      ${sets.mocks.map(m => block(`${m.exam}: questions you have right`, m.domains.map(d => row(d.title, d.right, d.questions, 'right last time')).join(''))).join('')}
      ${hist.attempts.length ? `<section class="ex-past"><h2>Recent sittings</h2><ol>${hist.attempts.map(a => `<li><span class="mark${markClass(a.score, sets.pass)}">${a.score}%</span><span class="t">${esc(a.title)}</span><span class="w">${a.correct}/${a.asked}</span><span class="w">${esc(when(a.finished))}</span></li>`).join('')}</ol></section>` : ''}`;
    show('progress');
    where('Progress');
  });

  /* ---------- collections ---------- */
  const openCollection = safe(async id => {
    const c = await api('collection', { id });
    $('#colTitle').textContent = c.title;
    $('#colSub').textContent = c.pieces.length ? `${c.pieces.length} piece${c.pieces.length > 1 ? 's' : ''}, collected while reading and reviewing.` : 'Nothing here yet.';
    $('#colBlocks').innerHTML = c.pieces.length ? c.pieces.slice().reverse().map(piece).join('') : `<p style="margin:0;color:var(--ink3);grid-column:1/-1">${id === 'wrong' ? 'Questions you get wrong land here on their own, with the right answer.' : 'Select a sentence or a command while reading, then press Collect.'}</p>`;
    show('collection', id);
    where('Collections', c.title);
  });

  /* ---------- review ---------- */
  let DUE = [], ci = 0, revealed = false;
  const renderCard = () => {
    const card = $('#card');
    if (ci >= DUE.length) {
      card.innerHTML = DUE.length
        ? `<p class="q">That's all for now.</p><p style="margin:0;color:var(--ink2)">Everything you reviewed comes back when you are about to forget it.</p><button class="btn pri" type="button" data-go="library" style="justify-self:start">Back to the library</button>`
        : `<p class="q">Nothing to review right now.</p><p style="margin:0;color:var(--ink2)">Questions you answer while reading come back here just before you would forget them.</p><button class="btn line" type="button" data-go="library" style="justify-self:start">Back to the library</button>`;
      return;
    }
    const c = DUE[ci]; revealed = false;
    const typed = c.kind === 'command'
      ? `<label class="cmdline rv-cmd"><span class="pr">${esc(c.mode || '#')}</span><input id="rvIn" type="text" spellcheck="false" autocomplete="off" aria-label="Type the command" placeholder="Type it, then Enter"></label>`
      : '';
    const ansText = c.kind === 'command' ? `<code class="rv-code">${esc(c.answer)}</code>` : esc(c.answer);
    card.innerHTML = `<p class="q">${esc(c.prompt)}</p>${typed}<p class="rv-mark" id="rvMark" hidden></p><button class="reveal" type="button" id="rv"><span class="k">${c.kind === 'command' ? 'Enter' : 'Space'}</span>${c.kind === 'command' ? 'Check' : 'Show answer'}</button><div class="ans" id="an" hidden><p style="margin:0;font:600 17px var(--f-ui);color:var(--ink)">${ansText}</p>${c.why ? `<p>${esc(c.why)}</p>` : ''}<div class="grades">${['Again', 'Hard', 'Good', 'Easy'].map((g, i) => `<button type="button" data-g="${g.toLowerCase()}"><b>${g} <span class="k">${i + 1}</span></b><span>${esc(c.previews[i])}</span></button>`).join('')}</div></div><div class="card-meta"><span>From ${esc(c.source)}</span><span>${ci + 1} of ${DUE.length}</span></div>`;
  };
  const openReview = safe(async () => { DUE = await api('review_due'); ci = 0; renderCard(); show('review'); const i = $('#rvIn'); if (i) i.focus(); });
  const reveal = safe(async () => {
    if (revealed || ci >= DUE.length) return;
    const c = DUE[ci], i = $('#rvIn');
    if (c.kind === 'command' && i && i.value.trim()) {
      const r = await api('check_command', { id: c.id, text: i.value });
      const m = $('#rvMark'); m.hidden = false; m.className = 'rv-mark ' + (r.correct ? 'good' : 'bad');
      m.textContent = r.correct ? 'Right. Grade how easily it came.' : 'Not that. Compare with the answer below.';
      i.disabled = true;
    }
    revealed = true; $('#an').hidden = false; $('#rv').hidden = true; lb.focus({ preventScroll: true });
  });
  const grade = safe(async g => { await api('review_grade', { id: DUE[ci].id, grade: g }); ci++; renderCard(); refresh(); const i = $('#rvIn'); if (i) i.focus(); });
  $('#card').addEventListener('keydown', e => { if (e.target.id === 'rvIn' && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); reveal(); } });
  $('#card').addEventListener('click', e => { if (e.target.closest('#rv')) reveal(); const g = e.target.closest('[data-g]'); if (g) grade(g.dataset.g); });

  /* ---------- settings ---------- */
  const CLOTHS = ['teal', 'plum', 'ochre', 'navy', 'moss', 'brick', 'slate', 'linen', 'graphite', 'rose'];
  const PATTERNS = ['rings', 'traces', 'grid', 'bits', 'waves', 'stripes', 'dots', 'plain'];
  const cap = w => w[0].toUpperCase() + w.slice(1);
  let CHECK = null, PICK = null, recover = null;
  const miniCover = (b, cls = '') => `<span class="cover mini c-${esc(b.cloth)} ${cls}">${coverSVG(b.pattern)}<span><span class="t">${esc(b.title)}</span></span></span>`;
  const coverPicker = (cloth, pattern) => `<div class="pick"><span class="pick-l">Cloth</span><div class="swatches" role="radiogroup" aria-label="Cloth">${CLOTHS.map(c => `<button type="button" role="radio" class="sw c-${c}" data-cloth="${c}" aria-checked="${c === cloth}" title="${cap(c)}"></button>`).join('')}</div><span class="pick-l">Pattern</span><div class="pats" role="radiogroup" aria-label="Pattern">${PATTERNS.map(x => `<button type="button" role="radio" class="pat" data-pattern="${x}" aria-checked="${x === pattern}">${cap(x)}</button>`).join('')}</div></div>`;
  const renderCheck = () => {
    const out = $('#bkOut'); if (!out) return;
    if (!CHECK) { out.innerHTML = ''; return; }
    if (!CHECK.ok) {
      out.innerHTML = `<div class="bk-res bad"><b>Octet can't read it yet</b><ul>${CHECK.problems.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>Paste these back to the assistant and ask it to fix them, or fix them in the box above.</p><button class="btn line" type="button" data-set="copy-problems">Copy the problems</button></div>`;
      return;
    }
    const c = CHECK, b = { title: c.title, cloth: PICK.cloth, pattern: PICK.pattern };
    out.innerHTML = `<div class="bk-res"><div class="bk-prev">${miniCover(b, 'big')}</div><div class="bk-info"><b>${esc(c.title)}</b><span>${esc(c.short)}. ${c.chapters.length} chapter${c.chapters.length === 1 ? '' : 's'}, ${c.pages} page${c.pages === 1 ? '' : 's'}, ${c.asks} thing${c.asks === 1 ? '' : 's'} to answer.</span><ol class="bk-chs">${c.chapters.map(ch => `<li><span>${ch.number}</span>${esc(ch.title)}<i>${ch.pages} page${ch.pages === 1 ? '' : 's'}</i></li>`).join('')}</ol>${coverPicker(PICK.cloth, PICK.pattern)}<div class="bk-go"><button class="btn pri" type="button" data-set="import">${c.updates ? `Add to ${esc(c.updates)}` : 'Put it on my shelf'}</button>${c.updates ? `<span>${c.shipped ? 'Your chapters sit on top of the shipped ones. You can undo them any time.' : 'The chapters in this text replace the same chapters in your book. The others stay.'}</span>` : ''}</div></div></div>`;
  };
  const renderSettings = about => {
    $('#setIn').innerHTML = `<div class="lib-head"><h1>Settings</h1><p>Everything Octet keeps is on this computer.</p></div>
      <section class="set-sec"><h2>Add a book of your own</h2><p class="set-p">Turn your class PDFs into a book on your shelf, with the same reader, highlights, questions and review as the others. An assistant reads the PDF and writes the pages in Octet's format. You paste its answer here.</p>
        <ol class="steps">
          <li><div><b>Copy the prompt</b><span>It tells the assistant exactly how Octet's pages are written.</span><div class="row"><button class="btn line" type="button" data-set="copy-prompt">Copy the prompt</button><button class="btn ghost" type="button" data-set="show-prompt">Read it first</button></div><pre class="prompt" id="promptText" hidden></pre></div></li>
          <li><div><b>Give it your PDF</b><span>Open Claude, or another assistant that reads PDFs. Attach your PDF and paste the prompt. For a long PDF, ask for one chapter at a time; each answer adds that chapter to the same book.</span></div></li>
          <li><div><b>Paste the answer</b><span>Paste the assistant's whole answer, then check it. Nothing is added until you say so.</span><textarea id="bkText" spellcheck="false" placeholder="=== book ===&#10;id = &quot;my-notes&quot;&#10;title = &quot;…&quot;"></textarea><div class="row"><button class="btn pri" type="button" data-set="check">Check it</button><button class="btn ghost" type="button" data-set="clear">Clear</button></div></div></li>
        </ol>
        <div id="bkOut"></div>
      </section>
      <section class="set-sec"><h2>Books on your shelf</h2><p class="set-p">Any book can grow. Copy it as text, give it to an assistant with your notes or a newer PDF, and paste the answer above. Your chapters replace the same chapters; everything else stays.</p><div class="mybooks">${LIB.books.map(b => `<div class="mybook" data-id="${esc(b.id)}">${miniCover(b)}<div class="mb-t"><b>${esc(b.title)}</b><span>${b.yours ? 'Added by you' : b.changed ? 'Ships with Octet, with your changes' : 'Ships with Octet'}. ${b.pages} page${b.pages === 1 ? '' : 's'}${b.read ? `, ${b.read} read` : ''}.</span></div><div class="row"><button class="btn ghost" type="button" data-set="recover">Change the cover</button><button class="btn ghost" type="button" data-set="export">Copy as text</button>${b.yours ? '<button class="btn ghost danger" type="button" data-set="remove">Remove</button>' : b.changed ? '<button class="btn ghost danger" type="button" data-set="remove">Undo my changes</button>' : ''}</div>${recover === b.id ? `<div class="mb-pick">${coverPicker(b.cloth, b.pattern)}</div>` : ''}</div>`).join('')}</div>${(LIB.broken || []).length ? `<div class="bk-res bad"><b>Some of your books couldn't be read</b><ul>${LIB.broken.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</section>
      <section class="set-sec" id="voiceSet"></section>
      <section class="set-sec"><h2>Where your things are</h2><dl class="where"><dt>Highlights, notes, review and labs</dt><dd>${esc(about.data)}</dd><dt>Books you added</dt><dd>${esc(about.books)}</dd><dt>Version</dt><dd>Octet ${esc(about.version)}</dd></dl></section>`;
    renderCheck();
    if (window.OCTET_READER) window.OCTET_READER.settings($('#voiceSet'));
  };
  let ABOUT = null;
  const openSettings = safe(async () => { ABOUT = ABOUT || await api('about'); renderSettings(ABOUT); show('settings'); where('Settings'); });
  const copy = async (text, said) => { try { await navigator.clipboard.writeText(text); toast(said); } catch { toast("Couldn't reach the clipboard."); } };
  $('#setIn').addEventListener('click', safe(async e => {
    const sw = e.target.closest('[data-cloth]'), pt = e.target.closest('[data-pattern]');
    const mb = e.target.closest('.mybook');
    if ((sw || pt) && mb) {
      const b = LIB.books.find(x => x.id === mb.dataset.id);
      await api('book_cover', { id: b.id, cloth: sw ? sw.dataset.cloth : b.cloth, pattern: pt ? pt.dataset.pattern : b.pattern });
      await refresh(); renderSettings(ABOUT); return;
    }
    if (sw || pt) { if (sw) PICK.cloth = sw.dataset.cloth; if (pt) PICK.pattern = pt.dataset.pattern; renderCheck(); return; }
    const a = e.target.closest('[data-set]'); if (!a || a.disabled) return;
    const act = a.dataset.set;
    // Checking or adding a whole book takes a moment; say so on the button.
    const busy = { check: 'Checking…', import: 'Adding…' }[act];
    if (busy) { a.disabled = true; a.dataset.was = a.textContent; a.textContent = busy; await new Promise(r => setTimeout(r, 30)); }
    try { await settingsAct(a, act, mb); } finally { if (busy && a.isConnected) { a.disabled = false; a.textContent = a.dataset.was; } }
  }));
  const settingsAct = async (a, act, mb) => {
    if (act === 'copy-prompt') copy(await api('book_prompt'), 'Prompt copied. Paste it into your assistant with your PDF.');
    else if (act === 'show-prompt') { const pre = $('#promptText'); if (pre.hidden) pre.textContent = await api('book_prompt'); pre.hidden = !pre.hidden; a.textContent = pre.hidden ? 'Read it first' : 'Hide it'; }
    else if (act === 'clear') { $('#bkText').value = ''; CHECK = null; renderCheck(); }
    else if (act === 'check') {
      const text = $('#bkText').value; if (!text.trim()) { toast('Paste the answer first.'); return; }
      CHECK = await api('book_check', { text }); if (CHECK.ok) PICK = { cloth: CHECK.cloth, pattern: CHECK.pattern };
      renderCheck(); $('#bkOut').scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    } else if (act === 'copy-problems') copy('Octet could not read the book yet. Please fix these and send the whole book again:\n' + CHECK.problems.map(x => '- ' + x).join('\n'), 'Problems copied.');
    else if (act === 'import') {
      const r = await api('book_import', { text: $('#bkText').value, cloth: PICK.cloth, pattern: PICK.pattern });
      const title = CHECK.updates || CHECK.title;
      $('#bkText').value = ''; CHECK = null; await refresh(); renderSettings(ABOUT); toast(`${title} is on your shelf.`);
      void r;
    } else if (act === 'recover') { recover = recover === mb.dataset.id ? null : mb.dataset.id; renderSettings(ABOUT); }
    else if (act === 'export') copy(await api('book_export', { id: mb.dataset.id }), 'The whole book is copied as text.');
    else if (act === 'remove') {
      const b = LIB.books.find(x => x.id === mb.dataset.id), was = a.textContent;
      if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.textContent = b.yours ? 'Remove for good' : 'Undo them for good'; setTimeout(() => { if (a.isConnected) { a.dataset.sure = ''; a.textContent = was; } }, 4000); return; }
      await api('book_remove', { id: b.id }); await refresh(); renderSettings(ABOUT);
      toast(b.yours ? `${b.title} is off your shelf. Your notes on it stay saved.` : `${b.title} is back to the shipped pages.`);
    }
  };

  /* ---------- hiding the sidebars ---------- */
  const panes = { side: store.get('octet-side') !== 'hidden', list: store.get('octet-list') !== 'hidden' };
  const setPane = (k, on) => {
    panes[k] = on; lb.classList.toggle('no-' + k, !on); store.set('octet-' + k, on ? 'shown' : 'hidden');
    const b = k === 'side' ? $('#tbSide') : $('#listBtn');
    if (b) { b.setAttribute('aria-pressed', String(!on)); b.title = (on ? 'Hide ' : 'Show ') + (k === 'side' ? 'the sidebar (Ctrl B)' : 'the page list (Ctrl Shift B)'); }
  };
  setPane('side', panes.side); setPane('list', panes.list);
  $('#tbSide').addEventListener('click', () => setPane('side', !panes.side));
  $('#listBtn').addEventListener('click', () => setPane('list', !panes.list));
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b' || (labOn && e.shiftKey)) return;
    e.preventDefault();
    if (e.shiftKey) setPane('list', !panes.list); else setPane('side', !panes.side);
  });

  /* ---------- lab: the bench ---------- */
  // The lab is <octet-bench> from ./bench, the same kit any site can embed.
  const labw = $('#labw');
  let labOn = false, LABID = null;
  const bench = () => $('#bench');
  let MINE = false; // the open lab is one of yours, not a course lab
  const openLab = safe(async id => {
    await customElements.whenDefined('octet-bench');
    const r = await api('lab_def', { id });
    LABID = id; labOn = true; MINE = false;
    bench().removeAttribute('mode'); bench().setAttribute('back', 'Back to reading');
    labw.classList.add('on'); lb.classList.add('lab-open'); hideSel();
    const at = allPages().find(p => p.lab === id), loc = at && findPage(at.id);
    bench().setAttribute('context', loc ? `Lab in chapter ${loc.chapter.number} of ${loc.book.title}` : 'Lab');
    bench().load(r.lab, { state: r.state || undefined });
    if (loc) where(loc.book.title, loc.chapter.title, r.lab.title); else where('Lab', r.lab.title);
    setTimeout(() => bench().focus({ preventScroll: true }), 60);
  });
  // One of your labs: build mode shows the drawer and the task writer;
  // play mode is the lab as a student gets it.
  const openMine = safe(async (id, mode = 'build') => {
    await customElements.whenDefined('octet-bench');
    const r = await api('lab_def', { id, mine: true });
    LABID = id; labOn = true; MINE = true;
    labw.classList.add('on'); lb.classList.add('lab-open'); hideSel();
    const b = bench(), clean = s => s && { ...s, opened: [], pinged: [], tried: [], passed: false };
    b.setAttribute('mode', mode); b.setAttribute('back', 'Back to labs');
    b.setAttribute('context', r.lab.from === 'file' ? 'Opened from a file' : mode === 'build' ? 'Your lab, building' : 'Your lab');
    if (r.start) r.lab.start = r.start;
    b.load(r.lab, { state: (mode === 'build' ? r.board : r.state || r.start || clean(r.board)) || undefined });
    where('Labs', r.lab.title);
    setTimeout(() => b.focus({ preventScroll: true }), 60);
  });
  // What the bench holds goes where it belongs: your build, or your progress.
  const saveBench = (state, mode) => {
    if (!LABID) return;
    if (!MINE) { if (mode !== 'try') api('lab_save', { id: LABID, state }).catch(() => {}); return; }
    if (mode === 'build') api('lab_update', { id: LABID, board: state }).catch(() => {});
    else if (mode === 'play') api('lab_save', { id: LABID, mine: true, state }).catch(() => {});
  };
  // Save on the way out too: the bench's own save waits a moment after each change.
  const leaveLab = () => { if (LABID && bench().net) saveBench(bench().snapshot(), bench().mode); labOn = false; LABID = null; labw.classList.remove('on'); lb.classList.remove('lab-open'); closeCtx(); };
  const closeLab = async () => { const mine = MINE; leaveLab(); await refresh(); if (mine) openLabs(); else if (PAGE) openPage(PAGE.page.id); else renderLibrary(); };
  labw.addEventListener('bench-back', closeLab);
  labw.addEventListener('bench-cml', safe(async e => {
    const name = `${String(e.detail.lab || 'lab').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-cml`;
    if (window.__TAURI__) toast(`Saved ${await api('cml_save', { id: name, text: e.detail.yaml })}`);
    else download(`${name}.yaml`, e.detail.yaml);
  }));
  labw.addEventListener('bench-change', e => { if (e.detail.lab === LABID) saveBench(e.detail.state, e.detail.mode); });
  labw.addEventListener('bench-edit', e => { if (MINE && e.detail.lab === LABID) { api('lab_update', { id: LABID, title: e.detail.title.trim() || 'Untitled lab', summary: e.detail.summary, task: e.detail.task }).catch(() => {}); where('Labs', e.detail.title); } });
  labw.addEventListener('bench-start', e => { if (MINE && e.detail.lab === LABID) api('lab_update', { id: LABID, start: e.detail.state }).catch(() => {}); });
  labw.addEventListener('bench-passed', safe(async e => {
    if (!LABID || e.detail.lab !== LABID || e.detail.mode === 'try') return;
    await api('lab_pass', MINE ? { id: LABID, mine: true } : { id: LABID }); refresh();
  }));

  /* ---------- the Labs view ---------- */
  let LABS = null, NAMING = false;
  const STATE = { new: 'Not started', started: 'In progress', passed: 'Passed' };
  const renderLabs = () => {
    const mine = LABS.mine.filter(l => l.from !== 'file'), shared = LABS.mine.filter(l => l.from === 'file');
    const card = l => `<div class="labcard" data-mine="${esc(l.id)}"><b>${esc(l.title)}</b><span>${l.devices} device${l.devices === 1 ? '' : 's'}, ${l.tasks} task${l.tasks === 1 ? '' : 's'}${l.state === 'new' ? '' : '. ' + STATE[l.state]}</span>${l.summary ? `<p>${esc(l.summary)}</p>` : ''}<div class="row"><button class="btn ghost" type="button" data-labact="build">Build</button><button class="btn ghost" type="button" data-labact="play">${l.from === 'file' ? 'Open' : 'Try it'}</button><button class="btn ghost" type="button" data-labact="export">Export</button><button class="btn ghost danger" type="button" data-labact="delete">Delete</button></div></div>`;
    const newCard = NAMING
      ? `<div class="labcard"><form id="labNew"><b>Name your lab</b><input name="title" placeholder="Two PCs and a switch" maxlength="80" autocomplete="off" aria-label="Lab name"><div class="row"><button class="btn pri" type="submit">Start building</button><button class="btn ghost" type="button" data-labact="cancel">Cancel</button></div></form></div>`
      : `<button class="labcard new" type="button" data-labact="new"><b>New lab</b><span>A blank bench and a drawer of devices</span></button>`;
    const books = LABS.books.map(b => `<div><h3>${esc(b.title)}</h3><div class="ch-list">${b.labs.map(l => `<button class="ch" type="button" data-lab="${esc(l.id)}"><span>Lab</span>${esc(l.title)}<span class="st-${l.state}">${STATE[l.state]}</span></button>`).join('')}</div></div>`).join('');
    $('#labsIn').innerHTML = `<div class="lib-head"><h1>Labs</h1><p>The labs from your books, and labs you build yourself. Drop a .octet-lab file anywhere here to open it.</p></div>
      <div class="lib-sec"><h2>From your books</h2><div class="lab-books">${books || '<p style="margin:0;color:var(--ink3)">No book has a lab yet.</p>'}</div></div>
      <div class="lib-sec"><h2>Your labs</h2><div class="lab-grid">${newCard}${mine.map(card).join('')}</div></div>
      <div class="lib-sec"><h2>Opened from files <button type="button" data-labact="file">Open a lab file</button></h2>${shared.length ? `<div class="lab-grid">${shared.map(card).join('')}</div>` : '<p style="margin:0;color:var(--ink3)">Labs someone shared with you land here.</p>'}</div>`;
    const inp = $('#labNew input'); if (inp) inp.focus();
  };
  const openLabs = safe(async () => { LABS = await api('lab_list'); NAMING = false; renderLabs(); show('labs'); where('Labs'); });
  const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  const importLab = safe(async text => {
    const r = await api('lab_import', { text });
    if (!r.ok) { toast("Octet can't open that lab: " + r.problems.join('; ')); return; }
    LABS = await api('lab_list'); renderLabs(); show('labs'); where('Labs');
    toast(`${(LABS.mine.find(l => l.id === r.id) || {}).title || 'The lab'} is under Opened from files.`);
  });
  const readFile = f => { if (!f) return; if (f.size > 4e6) return toast("That file is too big to be a lab."); f.text().then(importLab); };
  $('#labsIn').addEventListener('submit', safe(async e => {
    e.preventDefault();
    const title = new FormData(e.target).get('title').trim() || 'Untitled lab';
    const r = await api('lab_new', { title }); openMine(r.id, 'build');
  }));
  $('#labsIn').addEventListener('click', safe(async e => {
    const a = e.target.closest('[data-labact]'); if (!a) return;
    const act = a.dataset.labact, card = a.closest('[data-mine]'), id = card && card.dataset.mine;
    if (act === 'new') { NAMING = true; renderLabs(); }
    else if (act === 'cancel') { NAMING = false; renderLabs(); }
    else if (act === 'file') $('#labFile').click();
    else if (act === 'build' || act === 'play') openMine(id, act);
    else if (act === 'export') {
      const l = LABS.mine.find(x => x.id === id);
      if (window.__TAURI__) { const path = await api('lab_export_file', { id }); toast(`Saved ${path}`); }
      else { download(`${id}.octet-lab`, await api('lab_export', { id })); toast(`${l.title} is saved as ${id}.octet-lab.`); }
    } else if (act === 'delete') {
      if (a.dataset.sure !== '1') { a.dataset.sure = '1'; a.textContent = 'Delete for good'; setTimeout(() => { if (a.isConnected) { a.dataset.sure = ''; a.textContent = 'Delete'; } }, 4000); return; }
      await api('lab_delete', { id }); LABS = await api('lab_list'); renderLabs();
    }
  }));
  $('#labFile').addEventListener('change', e => { readFile(e.target.files[0]); e.target.value = ''; });
  // Drop a lab file anywhere on the window.
  lb.addEventListener('dragover', e => { if (labOn || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); $('.labs-v').classList.add('drop'); });
  lb.addEventListener('dragleave', e => { if (e.target === lb || !lb.contains(e.relatedTarget)) $('.labs-v').classList.remove('drop'); });
  lb.addEventListener('drop', e => { if (labOn || !e.dataTransfer.files.length) return; e.preventDefault(); $('.labs-v').classList.remove('drop'); readFile(e.dataTransfer.files[0]); });

  /* ---------- navigation ---------- */
  lb.addEventListener('click', safe(async e => {
    const t = e.target;
    // The sidebar works during a lab too: going anywhere leaves it.
    if (labOn && !t.closest('#labw') && t.closest('[data-go], [data-book], [data-col], [data-open]')) leaveLab();
    const go = t.closest('[data-go]');
    if (go) {
      const v = go.dataset.go;
      if (v === 'library') { await refresh(); renderLibrary(); }
      else if (v === 'review') openReview();
      else if (v === 'exam') { stopExam(); openExam(); }
      else if (v === 'progress') openProgress();
      else if (v === 'settings') openSettings();
      else if (v === 'labs') openLabs();
      else if (v === 'reading') { const r = LIB.ribbon || (allPages()[0] && { page: allPages()[0].id }); if (r) openPage(r.page, r.block); }
      return;
    }
    const next = t.closest('[data-next]');
    if (next) { await api('mark_read', { page: PAGE.page.id }); await refresh(); if (next.dataset.lab) openLab(next.dataset.lab); else openPage(next.dataset.next); return; }
    if (t.closest('[data-done]')) { await api('mark_read', { page: PAGE.page.id }); await refresh(); renderLibrary(); return; }
    const lab = t.closest('[data-lab]'); if (lab) { openLab(lab.dataset.lab); return; }
    const open = t.closest('[data-open]'); if (open) { e.preventDefault(); openPage(open.dataset.open, open.dataset.block ? +open.dataset.block : undefined); return; }
    const book = t.closest('[data-book]'); if (book) { openBook(book.dataset.book); return; }
    const col = t.closest('[data-col]'); if (col) openCollection(col.dataset.col);
  }));

  lb.addEventListener('keydown', e => {
    if (labOn || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    if ((e.ctrlKey || e.metaKey) && e.key === '.') { e.preventDefault(); if (cur === 'reading') setFocus(!lb.classList.contains('focus')); return; }
    if (e.key === 'Escape') { hideSel(); setFocus(false); }
    if (cur === 'library' && e.key === 'Enter' && e.target === lb) { const b = $('#libIn .continue .btn.pri'); if (b) b.click(); }
    if (cur === 'review') {
      if (e.key === ' ') { e.preventDefault(); reveal(); }
      else if (revealed && /^[1-4]$/.test(e.key)) grade(['again', 'hard', 'good', 'easy'][+e.key - 1]);
    }
    if (cur === 'exam' && EX) {
      if (/^[1-9]$/.test(e.key) && +e.key <= EX.questions[EX.i].options.length) { e.preventDefault(); pickOpt(+e.key - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); stepExam(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stepExam(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepExam(1); }
    }
  });

  /* ---------- the window itself ---------- */
  const tauriWin = window.__TAURI__ && window.__TAURI__.window ? window.__TAURI__.window.getCurrentWindow() : null;
  if (tauriWin) {
    $('#tbCtl').hidden = false;
    const syncMax = async () => lb.classList.toggle('maxed', await tauriWin.isMaximized());
    $('#tbCtl').addEventListener('click', e => {
      const b = e.target.closest('[data-win]'); if (!b) return;
      if (b.dataset.win === 'min') tauriWin.minimize();
      else if (b.dataset.win === 'max') tauriWin.toggleMaximize().then(syncMax);
      else tauriWin.close();
    });
    tauriWin.onResized(syncMax); syncMax();
    tauriWin.onFocusChanged(({ payload }) => lb.classList.toggle('blurred', !payload));
  }

  // Our own right-click menu instead of the browser's.
  let ctx = null;
  const closeCtx = () => { if (ctx) { ctx.remove(); ctx = null; } };
  const openCtx = (x, y, items) => {
    closeCtx();
    ctx = document.createElement('div'); ctx.className = 'ctx'; ctx.setAttribute('role', 'menu');
    ctx.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : `<button type="button" role="menuitem" data-i="${i}" ${it.off ? 'disabled' : ''}>${esc(it.label)}${it.key ? `<span>${esc(it.key)}</span>` : ''}</button>`).join('');
    lb.appendChild(ctx);
    const r = ctx.getBoundingClientRect();
    ctx.style.left = Math.min(x, innerWidth - r.width - 8) + 'px'; ctx.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
    ctx.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; const it = items[+b.dataset.i]; closeCtx(); it.run(); });
  };
  document.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (e.composedPath().some(n => n.id === 'bench')) return; // the bench has its own menu
    const field = e.target.closest('input, textarea');
    const sel = window.getSelection(), text = sel && !sel.isCollapsed ? sel.toString() : '';
    const items = [];
    if (field) {
      items.push({ label: 'Cut', key: 'Ctrl X', off: field.selectionStart === field.selectionEnd, run: () => document.execCommand('cut') });
      items.push({ label: 'Copy', key: 'Ctrl C', off: field.selectionStart === field.selectionEnd, run: () => document.execCommand('copy') });
      items.push({ label: 'Paste', key: 'Ctrl V', run: async () => { try { const t = await navigator.clipboard.readText(); field.setRangeText(t, field.selectionStart, field.selectionEnd, 'end'); } catch { toast('Use Ctrl V to paste here.'); } } });
      items.push('-', { label: 'Select all', key: 'Ctrl A', run: () => field.select() });
    } else if (text && cur === 'reading' && e.target.closest('#course p[data-b]')) {
      items.push({ label: 'Highlight', run: () => selbar.querySelector('[data-act="mark"]').click() });
      items.push({ label: 'Add a note', run: () => selbar.querySelector('[data-act="note"]').click() });
      items.push({ label: 'Collect', run: () => selbar.querySelector('[data-act="collect"]').click() });
      items.push('-', { label: 'Copy', key: 'Ctrl C', run: () => navigator.clipboard.writeText(text).catch(() => document.execCommand('copy')) });
    } else if (text) {
      items.push({ label: 'Copy', key: 'Ctrl C', run: () => navigator.clipboard.writeText(text).catch(() => document.execCommand('copy')) });
    } else {
      items.push({ label: 'Library', run: () => lb.querySelector('[data-go="library"]').click() });
      items.push({ label: 'Reading now', run: () => lb.querySelector('[data-go="reading"]').click() });
      items.push({ label: 'Review', run: () => lb.querySelector('[data-go="review"]').click() });
      items.push({ label: 'Labs', run: () => lb.querySelector('[data-go="labs"]').click() });
      items.push('-', { label: panes.side ? 'Hide the sidebar' : 'Show the sidebar', key: 'Ctrl B', run: () => setPane('side', !panes.side) });
      if (cur === 'reading') items.push({ label: panes.list ? 'Hide the page list' : 'Show the page list', key: 'Ctrl Shift B', run: () => setPane('list', !panes.list) });
      items.push({ label: 'Settings', run: () => openSettings() });
      items.push('-', { label: lb.dataset.theme === 'dark' ? 'Light theme' : 'Dark theme', run: () => setTheme(lb.dataset.theme === 'dark' ? 'light' : 'dark') });
    }
    openCtx(e.clientX, e.clientY, items);
  });
  document.addEventListener('pointerdown', e => { if (ctx && !e.target.closest('.ctx')) closeCtx(); }, true);
  window.addEventListener('blur', closeCtx);

  // This is an app, not a web page: no reload, print, find bar or view source.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeCtx();
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.key === 'F5' || e.key === 'F3' || e.key === 'F7' || (mod && ['r', 'p', 'u', 'f', 'g', 'j', 's', 'o', 'n', 'h'].includes(k)) || (mod && e.shiftKey && ['i', 'c'].includes(k)) || (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))) e.preventDefault();
  }, true);
  document.addEventListener('dragstart', e => { if (!e.target.closest || !e.target.closest('#course')) e.preventDefault(); });
  window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

  safe(async () => {
    await refresh(); renderLibrary();
    // The window stays hidden until the first screen is drawn, so it never flashes white.
    if (tauriWin) requestAnimationFrame(() => tauriWin.show());
  })();
})();
