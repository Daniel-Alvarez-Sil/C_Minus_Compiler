/* Shared behaviour for the C-Minus compiler study plan.
   No external dependencies; works from file:// */
(function () {
  'use strict';

  const PAGES = [
    { f: 'index.html', t: 'Roadmap (start here)' },
    { f: 'phase0-setup.html', t: 'Phase 0 · Setup & foundations' },
    { f: 'phase1-scanner-dfa.html', t: 'Phase 1 · Scanner by hand (DFA)' },
    { f: 'phase2-scanner-flex.html', t: 'Phase 2 · Scanner with Flex' },
    { f: 'phase3-parser.html', t: 'Phase 3 · Parser with Bison' },
    { f: 'phase4-symbol-table.html', t: 'Phase 4 · Symbol table & scopes' },
    { f: 'phase5-type-checking.html', t: 'Phase 5 · Type checking' },
    { f: 'phase6-exam-prep.html', t: 'Phase 6 · Exam preparation' }
  ];
  const here = (location.pathname.split('/').pop() || 'index.html');

  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(c => e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return e;
  }
  function sv(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in (attrs || {})) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || 'null');
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* storage unavailable: progress simply is not remembered */ }
    return null;
  }

  /* ---------- sidebar, table of contents, pager ---------- */
  function buildChrome() {
    const side = document.getElementById('side');
    if (side) {
      side.appendChild(el('div', { class: 'brand', html: 'C-Minus Compiler<small>self-study build plan</small>' }));
      PAGES.forEach(p => side.appendChild(el('a', { href: p.f, class: p.f === here ? 'here' : '', text: p.t })));
      const hs = document.querySelectorAll('main h2');
      if (hs.length) {
        side.appendChild(el('h4', { text: 'On this page' }));
        const toc = el('div', { class: 'toc' });
        hs.forEach((h, i) => {
          if (!h.id) h.id = 's' + (i + 1);
          toc.appendChild(el('a', { href: '#' + h.id, text: h.textContent }));
        });
        side.appendChild(toc);
      }
    }
    const pager = document.getElementById('pager');
    if (pager) {
      const i = PAGES.findIndex(p => p.f === here);
      pager.appendChild(i > 0 ? el('a', { href: PAGES[i - 1].f, text: '← ' + PAGES[i - 1].t }) : el('span'));
      pager.appendChild(i < PAGES.length - 1 ? el('a', { href: PAGES[i + 1].f, text: PAGES[i + 1].t + ' →' }) : el('span'));
    }
  }

  /* ---------- persistent checklists ---------- */
  function buildChecklists() {
    const items = document.querySelectorAll('ul.check > li');
    if (!items.length) return;
    const key = 'cmplan:' + here;
    const saved = store(key) || [];
    const save = () => {
      const state = Array.from(items).map(li => li.querySelector('input').checked);
      store(key, state);
      store(key + ':sum', { done: state.filter(Boolean).length, total: state.length });
    };
    items.forEach((li, i) => {
      const cb = el('input', { type: 'checkbox', 'aria-label': 'done' });
      cb.checked = !!saved[i];
      li.classList.toggle('done', cb.checked);
      cb.addEventListener('change', () => { li.classList.toggle('done', cb.checked); save(); });
      li.insertBefore(cb, li.firstChild);
    });
    save();
  }
  function fillProgress() {
    document.querySelectorAll('[data-progress]').forEach(node => {
      const sum = store('cmplan:' + node.getAttribute('data-progress') + ':sum');
      const bar = el('div', { class: 'progress' }, [el('i')]);
      const pct = sum && sum.total ? Math.round(100 * sum.done / sum.total) : 0;
      bar.firstChild.style.width = pct + '%';
      node.appendChild(bar);
      node.appendChild(el('small', { text: sum ? (sum.done + ' / ' + sum.total + ' steps') : 'not started' }));
    });
  }

  /* ---------- tiny C-ish syntax highlighter for <pre class="c"> ---------- */
  function highlight() {
    const KW = 'int|void|char|if|else|while|return|switch|case|break|default|typedef|struct|union|enum|static|extern|for|do|const|sizeof';
    const re = new RegExp('(/\\*[\\s\\S]*?\\*/)|("(?:[^"\\\\\\n]|\\\\.)*"|\'(?:[^\'\\\\\\n]|\\\\.)*\')|\\b(' + KW + ')\\b', 'g');
    document.querySelectorAll('pre.c').forEach(pre => {
      const t = pre.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      pre.innerHTML = '<code>' + t.replace(re, (m, c, s, k) =>
        c ? '<span class="cm">' + c + '</span>' : s ? '<span class="st">' + s + '</span>' : '<span class="kw">' + k + '</span>') + '</code>';
    });
  }

  /* ---------- step-through animation player ----------
     stepper('id', { n, render(i, root), captions: [..] | (i)=>string, interval })
     The element keeps its own markup as the "stage"; controls and caption are appended. */
  function stepper(id, opt) {
    const root = typeof id === 'string' ? document.getElementById(id) : id;
    if (!root) return null;
    root.classList.add('anim');
    const cap = el('div', { class: 'cap', 'aria-live': 'polite' });
    const bPrev = el('button', { type: 'button', text: '◀ Back' });
    const bNext = el('button', { type: 'button', class: 'primary', text: 'Next ▶' });
    const bPlay = el('button', { type: 'button', text: '▶ Play' });
    const bReset = el('button', { type: 'button', text: '⟲ Restart' });
    const count = el('span', { class: 'count' });
    root.appendChild(cap);
    root.appendChild(el('div', { class: 'ctl' }, [bPrev, bNext, bPlay, bReset, count]));
    let i = 0, n = opt.n, timer = null;
    function stop() { if (timer) { clearInterval(timer); timer = null; bPlay.textContent = '▶ Play'; } }
    function show() {
      opt.render(i, root);
      const c = typeof opt.captions === 'function' ? opt.captions(i) : (opt.captions || [])[i];
      cap.innerHTML = c || '';
      cap.style.display = c ? '' : 'none';
      count.textContent = 'step ' + (i + 1) + ' / ' + n;
      bPrev.disabled = i === 0; bNext.disabled = i === n - 1;
    }
    bPrev.onclick = () => { stop(); if (i > 0) { i--; show(); } };
    bNext.onclick = () => { stop(); if (i < n - 1) { i++; show(); } };
    bReset.onclick = () => { stop(); i = 0; show(); };
    bPlay.onclick = () => {
      if (timer) return stop();
      if (i === n - 1) i = 0;
      show();
      bPlay.textContent = '❚❚ Pause';
      timer = setInterval(() => { if (i < n - 1) { i++; show(); } else stop(); }, opt.interval || 1500);
    };
    show();
    return { reset(newN) { stop(); n = newN; i = 0; show(); }, go(k) { stop(); i = Math.max(0, Math.min(n - 1, k)); show(); } };
  }

  /* ---------- tree drawing ----------
     node = { label, sub, cls, kids: [...] }   (sub = small second line) */
  function drawTree(svg, root, opt) {
    svg = typeof svg === 'string' ? document.getElementById(svg) : svg;
    if (!svg) return;
    opt = Object.assign({ h: 34, gapY: 30, gapX: 12, pad: 10, char: 7.3 }, opt || {});
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const hh = n => (n.sub ? opt.h + 12 : opt.h);
    function measure(n) {
      n._w = Math.max(40, Math.max(String(n.label).length, n.sub ? String(n.sub).length * 0.85 : 0) * opt.char + 20);
      const kids = n.kids || [];
      kids.forEach(measure);
      const kw = kids.reduce((a, k) => a + k._sw, 0) + opt.gapX * Math.max(0, kids.length - 1);
      n._sw = Math.max(n._w, kw);
      n._kw = kw;
    }
    let maxY = 0;
    function place(n, x, y) {
      n._x = x + n._sw / 2; n._y = y;
      maxY = Math.max(maxY, y + hh(n));
      let cx = x + (n._sw - n._kw) / 2;
      (n.kids || []).forEach(k => { place(k, cx, y + hh(n) + opt.gapY); cx += k._sw + opt.gapX; });
    }
    measure(root); place(root, opt.pad, opt.pad);
    const edges = sv('g'), nodes = sv('g');
    function paint(n) {
      (n.kids || []).forEach(k => {
        edges.appendChild(sv('line', { class: 'edge' + (k.ecls ? ' ' + k.ecls : ''), x1: n._x, y1: n._y + hh(n), x2: k._x, y2: k._y }));
        paint(k);
      });
      const g = sv('g', n.cls && /hot/.test(n.cls) ? { class: 'hotlabel' } : {});
      g.appendChild(sv('rect', { class: 'node ' + (n.cls || ''), x: n._x - n._w / 2, y: n._y, width: n._w, height: hh(n), rx: 8 }));
      g.appendChild(sv('text', { class: 'lbl mono', x: n._x, y: n._y + 21, 'text-anchor': 'middle' }, n.label));
      if (n.sub) g.appendChild(sv('text', { class: 'small', x: n._x, y: n._y + 37, 'text-anchor': 'middle' }, n.sub));
      nodes.appendChild(g);
    }
    paint(root);
    svg.appendChild(edges); svg.appendChild(nodes);
    const W = root._sw + opt.pad * 2, H = maxY + opt.pad;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.style.maxWidth = Math.min(W, opt.maxWidth || W) + 'px';   /* never scale a small tree up */
    svg.style.margin = '0 auto';
  }

  /* ---------- state-machine / graph drawing ----------
     nodes: [{id, x, y, label, r, final}]
     edges: [{from, to, label, bend, loop:'up'|'down'|'left'|'right', lx, ly}]
     returns { mark(nodeId, edgeIndex) } */
  function drawGraph(svg, nodes, edges, opt) {
    svg = typeof svg === 'string' ? document.getElementById(svg) : svg;
    if (!svg) return null;
    opt = Object.assign({ r: 30 }, opt || {});
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const uid = svg.id || ('g' + Math.random().toString(36).slice(2));
    const defs = sv('defs');
    [['a', 'arrowhead'], ['h', 'arrowhead-hot']].forEach(([s, c]) => {
      const m = sv('marker', { id: uid + '-' + s, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
      m.appendChild(sv('path', { d: 'M0,0 L10,5 L0,10 z', class: c }));
      defs.appendChild(m);
    });
    svg.appendChild(defs);
    const byId = {}; nodes.forEach(n => { byId[n.id] = n; n.r = n.r || opt.r; });
    const eEls = [], lEls = [], nEls = {};
    edges.forEach(e => {
      const a = byId[e.from], b = byId[e.to];
      let d, lx, ly;
      if (e.from === e.to) {
        const dir = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[e.loop || 'up'];
        const px = -dir[1], py = dir[0], r = a.r;
        const sx = a.x + dir[0] * r * 0.8 + px * r * 0.6, sy = a.y + dir[1] * r * 0.8 + py * r * 0.6;
        const ex = a.x + dir[0] * r * 0.8 - px * r * 0.6, ey = a.y + dir[1] * r * 0.8 - py * r * 0.6;
        const c1x = a.x + dir[0] * r * 2.5 + px * r * 1.1, c1y = a.y + dir[1] * r * 2.5 + py * r * 1.1;
        const c2x = a.x + dir[0] * r * 2.5 - px * r * 1.1, c2y = a.y + dir[1] * r * 2.5 - py * r * 1.1;
        d = `M${sx},${sy} C${c1x},${c1y} ${c2x},${c2y} ${ex},${ey}`;
        lx = a.x + dir[0] * r * 2.35; ly = a.y + dir[1] * r * 2.35 + 4;
      } else {
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
        const bend = e.bend || 0;
        const mx = (a.x + b.x) / 2 - uy * bend, my = (a.y + b.y) / 2 + ux * bend;
        const a1 = Math.atan2(my - a.y, mx - a.x), a2 = Math.atan2(my - b.y, mx - b.x);
        const sx = a.x + Math.cos(a1) * a.r, sy = a.y + Math.sin(a1) * a.r;
        const ex = b.x + Math.cos(a2) * (b.r + 2), ey = b.y + Math.sin(a2) * (b.r + 2);
        d = `M${sx},${sy} Q${mx},${my} ${ex},${ey}`;
        const t = e.t === undefined ? 0.5 : e.t;
        const side = bend < 0 ? -1 : 1;   /* keep the label on the outside of a curved edge */
        lx = (1 - t) * (1 - t) * sx + 2 * (1 - t) * t * mx + t * t * ex - uy * 9 * side;
        ly = (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * my + t * t * ey + ux * 9 * side + 4;
      }
      const p = sv('path', { class: 'edge', d, 'marker-end': `url(#${uid}-a)` });
      svg.appendChild(p); eEls.push(p);
      const l = sv('text', { class: 'elabel', x: lx + (e.lx || 0), y: ly + (e.ly || 0), 'text-anchor': 'middle' }, e.label || '');
      svg.appendChild(l); lEls.push(l);
    });
    nodes.forEach(n => {
      const g = sv('g');
      const c = sv('circle', { class: 'node' + (n.final ? ' final' : ''), cx: n.x, cy: n.y, r: n.r });
      g.appendChild(c);
      const lines = String(n.label).split('\n');
      lines.forEach((ln, i) => g.appendChild(sv('text', { class: 'mono', x: n.x, y: n.y + 4 + (i - (lines.length - 1) / 2) * 13, 'text-anchor': 'middle', 'font-size': n.fs || 11 }, ln)));
      svg.appendChild(g); nEls[n.id] = { c, g };
    });
    return {
      mark(nodeId, edgeIdx) {
        for (const k in nEls) { nEls[k].c.classList.toggle('hot', k === nodeId); nEls[k].g.classList.toggle('hotlabel', k === nodeId); }
        eEls.forEach((p, i) => {
          const on = i === edgeIdx;
          p.classList.toggle('hot', on);
          p.setAttribute('marker-end', `url(#${uid}-${on ? 'h' : 'a'})`);
          lEls[i].classList.toggle('hot', on);
        });
      }
    };
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  /* show a character the way a human wants to read it */
  function vis(ch) { return ch === ' ' ? '␣' : ch === '\n' ? '↵' : ch === '\t' ? '⇥' : ch === undefined || ch === null ? 'EOF' : ch; }

  window.G = { el, sv, stepper, drawTree, drawGraph, esc, vis, store };
  document.addEventListener('DOMContentLoaded', () => { buildChrome(); buildChecklists(); fillProgress(); highlight(); });
})();
