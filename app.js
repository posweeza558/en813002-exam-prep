/* ==========================================================================
   EN813002 Interactive Exam Prep — Visualizers, Simulators & Practice Logic
   ========================================================================== */

(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs = {}, parent = null) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function addArrowDefs(svg, prefix) {
    const defs = el('defs', {}, svg);
    const colors = [
      { id: `${prefix}-arr`, fill: '#525B6B' },
      { id: `${prefix}-arr-dfa`, fill: '#1D4ED8' },
      { id: `${prefix}-arr-nfa`, fill: '#7C3AED' },
      { id: `${prefix}-arr-eps`, fill: '#B45309' },
      { id: `${prefix}-arr-acc`, fill: '#047857' },
      { id: `${prefix}-arr-rej`, fill: '#B91C1C' },
      { id: `${prefix}-arr-hw`, fill: '#0F766E' },
    ];
    for (const c of colors) {
      const m = el('marker', {
        id: c.id,
        viewBox: '0 0 10 10',
        refX: '8.5',
        refY: '5',
        markerWidth: '7',
        markerHeight: '7',
        orient: 'auto-start-reverse',
      }, defs);
      el('path', { d: 'M 0 1.2 L 9 5 L 0 8.8 z', fill: c.fill }, m);
    }
  }

  function drawState(parent, id, x, y, label, opts = {}) {
    const r = opts.r || 26;
    const g = el('g', { class: `state-group ${opts.cls || ''}`, 'data-state': id }, parent);
    if (opts.clickable) g.style.cursor = 'pointer';
    if (opts.isStart) {
      const arrowId = opts.startArrow || 'url(#dfa-arr)';
      const sx = opts.startFrom === 'top' ? x : x - r - 38;
      const sy = opts.startFrom === 'top' ? y - r - 36 : y;
      const ex = opts.startFrom === 'top' ? x : x - r - 4;
      const ey = opts.startFrom === 'top' ? y - r - 4 : y;
      el('line', {
        x1: sx, y1: sy, x2: ex, y2: ey,
        stroke: '#171A21', 'stroke-width': '2.4',
        'marker-end': arrowId,
      }, g);
    }
    el('circle', { class: 'state-circle', cx: x, cy: y, r }, g);
    if (opts.isAccept) {
      el('circle', { class: 'state-inner', cx: x, cy: y, r: r - 5 }, g);
    }
    const t = el('text', { class: 'state-label', x, y }, g);
    if (opts.fontSize) t.style.fontSize = `${opts.fontSize}px`;
    t.textContent = label;
    return g;
  }

  function drawEdge(parent, id, d, lx, ly, label, opts = {}) {
    const g = el('g', { class: `edge-group ${opts.cls || ''}`, 'data-edge': id }, parent);
    const p = el('path', {
      class: `edge-path ${opts.eps ? 'eps' : ''}`,
      d,
      'marker-end': opts.marker || 'url(#dfa-arr)',
    }, g);
    if (opts.stroke) p.style.stroke = opts.stroke;
    if (opts.strokeWidth) p.style.strokeWidth = opts.strokeWidth;

    if (label) {
      const padX = Math.max(20, label.length * 9 + 10);
      el('rect', {
        class: 'edge-label-bg',
        x: lx - padX / 2,
        y: ly - 10,
        width: padX,
        height: 18,
        rx: 4,
      }, g);
      const t = el('text', {
        class: 'edge-label',
        x: lx,
        y: ly + 4,
        'text-anchor': 'middle',
      }, g);
      if (opts.labelColor) t.style.fill = opts.labelColor;
      t.textContent = label;
    }
    return g;
  }

  /* ========================================================================
     GLOBAL NAVIGATION & PROGRESS TRACKING
     ======================================================================== */
  const solvedTracker = { dfa: {}, nfa: {} };

  function updateGlobalProgress() {
    const dfaRight = Object.values(solvedTracker.dfa).filter(Boolean).length;
    const nfaRight = Object.values(solvedTracker.nfa).filter(Boolean).length;
    const total = dfaRight + nfaRight;
    const pill = document.getElementById('global-progress');
    if (pill) {
      pill.querySelector('span').textContent = `ฝึกแล้ว ${total}/14 ข้อ`;
    }
  }

  function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach(sec => {
      sec.classList.toggle('active', sec.id === `view-${viewId}`);
    });
    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.nav === viewId);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('[data-nav]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      switchView(btn.dataset.nav);
    });
  });

  // HW#1 sub-pills (supports single problem or 'all')
  document.querySelectorAll('.hw-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const id = pill.dataset.hw;
      document.querySelectorAll('.hw-pill').forEach(p => p.classList.toggle('active', p === pill));
      document.querySelectorAll('.hw-pane').forEach(pane => {
        pane.classList.toggle('active', id === 'all' || pane.id === `hw-${id}`);
      });
    });
  });

  /* ========================================================================
     PART 1: CLO #1.1 — DFA SIMULATOR & PRACTICE (Q1, Q2)
     ======================================================================== */
  const DFA_TRANS = {
    q1: { a: 'q2', b: 'q3' },
    q2: { a: 'q4', b: 'q3' },
    q3: { a: 'q2', b: 'q4' },
    q4: { a: 'q4', b: 'q4' },
  };
  const DFA_ACCEPT = new Set(['q2', 'q3']);

  function traceDFA(str) {
    const steps = [{ state: 'q1', edge: null, ch: null }];
    let cur = 'q1';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const next = DFA_TRANS[cur][ch];
      steps.push({ state: next, edge: `${cur}-${ch}-${next}`, ch, prev: cur });
      cur = next;
    }
    return { steps, accepted: DFA_ACCEPT.has(cur) };
  }

  const dfaState = {
    input: 'abaabb',
    trace: null,
    idx: 0,
    timer: null,
  };

  function renderDFADiagram() {
    const svg = document.getElementById('dfa-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'dfa');

    const step = dfaState.trace.steps[dfaState.idx];
    const isFinal = dfaState.idx === dfaState.trace.steps.length - 1;
    const activeEdge = step.edge;

    const edges = [
      { id: 'q1-a-q2', d: 'M 140 130 Q 158 68 238 66', lx: 185, ly: 78, lbl: 'a' },
      { id: 'q1-b-q3', d: 'M 140 180 Q 158 242 238 244', lx: 185, ly: 234, lbl: 'b' },
      { id: 'q2-b-q3', d: 'M 255 96 L 255 214', lx: 237, ly: 156, lbl: 'b' },
      { id: 'q3-a-q2', d: 'M 285 214 L 285 96', lx: 303, ly: 156, lbl: 'a' },
      { id: 'q2-a-q4', d: 'M 298 66 Q 378 68 398 128', lx: 355, ly: 78, lbl: 'a' },
      { id: 'q3-b-q4', d: 'M 298 244 Q 378 242 398 182', lx: 355, ly: 234, lbl: 'b' },
      { id: 'q4-loop', d: 'M 426 138 C 488 106, 488 204, 426 172', lx: 492, ly: 155, lbl: 'a, b' },
    ];

    edges.forEach(e => {
      const isAct = activeEdge === e.id || (e.id === 'q4-loop' && (activeEdge === 'q4-a-q4' || activeEdge === 'q4-b-q4'));
      drawEdge(svg, e.id, e.d, e.lx, e.ly, e.lbl, {
        cls: isAct ? 'active' : '',
        marker: isAct ? 'url(#dfa-arr-dfa)' : 'url(#dfa-arr)',
      });
    });

    const nodes = [
      { id: 'q1', x: 132, y: 155, isStart: true, isAccept: false },
      { id: 'q2', x: 270, y: 66, isStart: false, isAccept: true },
      { id: 'q3', x: 270, y: 244, isStart: false, isAccept: true },
      { id: 'q4', x: 404, y: 155, isStart: false, isAccept: false },
    ];

    nodes.forEach(n => {
      let cls = '';
      if (step.state === n.id) {
        if (isFinal) cls = dfaState.trace.accepted ? 'accepted' : 'rejected';
        else cls = 'active';
      }
      drawState(svg, n.id, n.x, n.y, n.id, {
        r: 28,
        isStart: n.isStart,
        isAccept: n.isAccept,
        cls,
        startArrow: 'url(#dfa-arr)',
      });
    });
  }

  function renderDFAPanel() {
    renderDFADiagram();

    // Tape
    const tape = document.getElementById('dfa-tape');
    tape.innerHTML = '';
    if (dfaState.input.length === 0) {
      tape.innerHTML = '<span class="mono" style="color:var(--ink-muted);">ε (สตริงว่าง)</span>';
    } else {
      for (let i = 0; i < dfaState.input.length; i++) {
        const c = document.createElement('span');
        c.className = 'tape-cell';
        if (i < dfaState.idx - 1) c.classList.add('done');
        else if (i === dfaState.idx - 1) c.classList.add('current');
        c.textContent = dfaState.input[i];
        tape.appendChild(c);
      }
    }

    // Narration
    const nar = document.getElementById('dfa-narration');
    const step = dfaState.trace.steps[dfaState.idx];
    const total = dfaState.trace.steps.length - 1;
    const isFinal = dfaState.idx === total;

    let badgeHtml = `<span class="badge dfa">ขั้นที่ ${dfaState.idx} / ${total}</span>`;
    let desc = '';

    if (dfaState.idx === 0) {
      desc = `เริ่มต้นที่ Start state <strong>q1</strong> ยังไม่ได้อ่านตัวอักษรใดๆ — กดปุ่ม <strong>"ก้าวถัดไป →"</strong> เพื่อเริ่มอ่านอักขระตัวแรก`;
    } else {
      const reason = step.state === 'q4'
        ? (step.prev === 'q4'
          ? 'อยู่ในหลุมดำ q4 แล้ว จะอ่าน a หรือ b ก็วนอยู่ที่ q4 ตลอด'
          : `เกิดตัวอักษร <strong>${step.ch}${step.ch}</strong> ติดกัน! ตกหลุมดำ <strong>q4</strong> ทันที`)
        : `ตัวอักษรสลับกันถูกต้อง เดินต่อไปยัง <strong>${step.state}</strong> (Accept state)`;
      desc = `อ่านตัวอักษร <span class="inline-code">${step.ch}</span>: เดินจาก <strong>${step.prev}</strong> → <strong>${step.state}</strong> — ${reason}`;
    }

    if (isFinal) {
      const verdict = dfaState.trace.accepted
        ? '<span class="badge accept">ผลลัพธ์: ACCEPT ✓</span>'
        : '<span class="badge reject">ผลลัพธ์: REJECT ✕</span>';
      badgeHtml = verdict;
      desc += dfaState.trace.accepted
        ? `<br><strong style="color:var(--accept-accent);">อ่านครบทุกตัวแล้ว! หยุดที่ ${step.state} ซึ่งเป็นวงกลม 2 ชั้น (Accept state) → ACCEPT</strong>`
        : `<br><strong style="color:var(--reject-accent);">อ่านครบทุกตัวแล้ว! หยุดที่ ${step.state} ซึ่งไม่ใช่วงกลม 2 ชั้น → REJECT</strong>`;
    }

    nar.innerHTML = `
      <div class="step-narration-title">
        <span>สถานะปัจจุบัน: <span class="mono">${step.state}</span></span>
        ${badgeHtml}
      </div>
      <div style="font-size:0.9rem; color:var(--ink-secondary);">${desc}</div>
    `;

    // Sequence chain
    const seq = document.getElementById('dfa-seq');
    seq.innerHTML = '';
    for (let i = 0; i <= dfaState.idx; i++) {
      const s = dfaState.trace.steps[i];
      if (i > 0) {
        const arr = document.createElement('span');
        arr.className = 'seq-arrow';
        arr.innerHTML = `<span style="color:var(--dfa-accent); font-weight:700;">${s.ch}</span><span>→</span>`;
        seq.appendChild(arr);
      }
      const pill = document.createElement('span');
      pill.className = 'seq-node';
      if (i === dfaState.idx) {
        if (isFinal) pill.classList.add(dfaState.trace.accepted ? 'final-accept' : 'final-reject');
        else pill.classList.add('curr');
      }
      pill.textContent = s.state;
      seq.appendChild(pill);
    }

    document.getElementById('dfa-prev-btn').disabled = dfaState.idx === 0;
    document.getElementById('dfa-next-btn').disabled = isFinal;
  }

  function loadDFAString(raw, autoToEnd = false) {
    stopDFAPlay();
    const cleaned = raw.toLowerCase().replace(/[^ab]/g, '');
    dfaState.input = cleaned;
    document.getElementById('dfa-input').value = cleaned;
    dfaState.trace = traceDFA(cleaned);
    dfaState.idx = autoToEnd ? dfaState.trace.steps.length - 1 : 0;
    renderDFAPanel();
  }

  function stopDFAPlay() {
    if (dfaState.timer) {
      clearInterval(dfaState.timer);
      dfaState.timer = null;
      document.getElementById('dfa-play-btn').textContent = 'เล่นอัตโนมัติ';
    }
  }

  document.getElementById('dfa-load-btn').addEventListener('click', () => {
    loadDFAString(document.getElementById('dfa-input').value);
  });
  document.getElementById('dfa-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadDFAString(e.target.value);
  });
  document.getElementById('dfa-prev-btn').addEventListener('click', () => {
    stopDFAPlay();
    if (dfaState.idx > 0) { dfaState.idx--; renderDFAPanel(); }
  });
  document.getElementById('dfa-next-btn').addEventListener('click', () => {
    stopDFAPlay();
    if (dfaState.idx < dfaState.trace.steps.length - 1) { dfaState.idx++; renderDFAPanel(); }
  });
  document.getElementById('dfa-reset-btn').addEventListener('click', () => {
    stopDFAPlay();
    dfaState.idx = 0;
    renderDFAPanel();
  });
  document.getElementById('dfa-play-btn').addEventListener('click', () => {
    if (dfaState.timer) {
      stopDFAPlay();
      return;
    }
    if (dfaState.idx >= dfaState.trace.steps.length - 1) {
      dfaState.idx = 0;
      renderDFAPanel();
    }
    document.getElementById('dfa-play-btn').textContent = 'หยุดเล่น';
    dfaState.timer = setInterval(() => {
      if (dfaState.idx < dfaState.trace.steps.length - 1) {
        dfaState.idx++;
        renderDFAPanel();
      } else {
        stopDFAPlay();
      }
    }, 750);
  });
  document.getElementById('dfa-preset-main').addEventListener('click', () => loadDFAString('abaabb'));
  document.getElementById('dfa-preset-accept').addEventListener('click', () => loadDFAString('bababab'));

  // DFA Question 2 Practice Grid
  const DFA_Q2_ITEMS = [
    { str: 'aba', ans: 'accept', why: 'q1 → q2 → q3 → q2 (Accept) — สลับ a, b ตลอด ไม่มีตัวซ้ำติดกัน' },
    { str: 'bba', ans: 'reject', why: 'q1 → q3 → q4 → q4 (Reject) — เจอ bb ตั้งแต่ 2 ตัวแรก ตกหลุม q4' },
    { str: 'aabbb', ans: 'reject', why: 'q1 → q2 → q4 → q4 → q4 → q4 (Reject) — เจอ aa ตกหลุม q4' },
    { str: 'babba', ans: 'reject', why: 'q1 → q3 → q2 → q3 → q4 → q4 (Reject) — เจอ bb กลางสตริง ตกหลุม q4' },
    { str: 'abababb', ans: 'reject', why: 'สลับสวยมาจนถึงตัวรองสุดท้าย แต่จบด้วย bb → ตกหลุม q4 (Reject)' },
    { str: 'bababab', ans: 'accept', why: 'q1 → q3 → q2 → q3 → q2 → q3 → q2 → q3 (Accept) — สลับ b, a ครบทุกตัว!' },
    { str: 'aabbaabb', ans: 'reject', why: 'ขึ้นต้นด้วย aa ก็ตกหลุม q4 ตั้งแต่ตัวที่ 2 แล้ว (Reject)' },
    { str: 'bbababba', ans: 'reject', why: 'ขึ้นต้นด้วย bb ตกหลุม q4 ตั้งแต่ตัวที่ 2 แล้ว (Reject)' },
  ];

  function buildDFAQ2() {
    const grid = document.getElementById('dfa-q2-grid');
    grid.innerHTML = '';
    DFA_Q2_ITEMS.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'q-item';
      card.dataset.idx = idx;
      card.innerHTML = `
        <div class="q-top">
          <span class="q-string">${item.str}</span>
          <div class="q-choices">
            <button class="choice-btn" data-pick="accept">accept</button>
            <button class="choice-btn" data-pick="reject">reject</button>
            <button class="btn btn-sm" data-sim="${item.str}" title="ส่งสตริงนี้ขึ้นไปจำลองภาพด้านบน">ดูภาพ</button>
          </div>
        </div>
        <div class="q-feedback">${item.why}</div>
      `;
      card.querySelectorAll('.choice-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const pick = btn.dataset.pick;
          const ok = pick === item.ans;
          solvedTracker.dfa[item.str] = ok;
          updateGlobalProgress();
          card.classList.remove('correct', 'wrong');
          card.classList.add(ok ? 'correct' : 'wrong');
          card.querySelectorAll('.choice-btn').forEach(b => b.classList.remove('picked-accept', 'picked-reject'));
          btn.classList.add(pick === 'accept' ? 'picked-accept' : 'picked-reject');
          const fb = card.querySelector('.q-feedback');
          fb.innerHTML = `<strong>${ok ? 'ถูกต้อง! ' : `ยังไม่ถูก (เฉลย: ${item.ans}) — `}</strong>${item.why}`;
          fb.classList.add('show');
        });
      });
      card.querySelector('[data-sim]').addEventListener('click', () => {
        loadDFAString(item.str);
        document.getElementById('dfa-svg').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      grid.appendChild(card);
    });
  }

  document.getElementById('dfa-reveal-all').addEventListener('click', () => {
    document.querySelectorAll('#dfa-q2-grid .q-item').forEach((card, i) => {
      const item = DFA_Q2_ITEMS[i];
      card.classList.remove('wrong');
      card.classList.add('correct');
      card.querySelectorAll('.choice-btn').forEach(b => {
        b.classList.remove('picked-accept', 'picked-reject');
        if (b.dataset.pick === item.ans) {
          b.classList.add(item.ans === 'accept' ? 'picked-accept' : 'picked-reject');
        }
      });
      const fb = card.querySelector('.q-feedback');
      fb.innerHTML = `<strong>เฉลย: ${item.ans}</strong> — ${item.why}`;
      fb.classList.add('show');
    });
  });

  document.getElementById('dfa-clear-all').addEventListener('click', () => {
    solvedTracker.dfa = {};
    updateGlobalProgress();
    buildDFAQ2();
  });

  /* ========================================================================
     PART 2: CLO #1.2 — NFA SIMULATOR, SHADOW CLONE TREE & TABLE
     ======================================================================== */
  // States: '0', '1', '2', '3'; Accept: '3'
  // 0 -a-> 1, 0 -b-> 2
  // 1 -b-> 0, 1 -ε-> 0
  // 2 -b-> 3
  const NFA_ACCEPT = new Set(['3']);

  function nfaStepSymbol(state, ch) {
    if (state === '0' && ch === 'a') return ['1'];
    if (state === '0' && ch === 'b') return ['2'];
    if (state === '1' && ch === 'b') return ['0'];
    if (state === '2' && ch === 'b') return ['3'];
    return [];
  }

  function nfaEpsClosure(states) {
    const out = new Set(states);
    const epsFrom = [];
    if (out.has('1') && !out.has('0')) {
      out.add('0');
      epsFrom.push('1->0');
    } else if (out.has('1')) {
      epsFrom.push('1->0');
    }
    return { set: Array.from(out).sort(), epsUsed: epsFrom.length > 0 };
  }

  // Build both Active-Set trace and Full Shadow Clone Tree!
  function traceNFA(str) {
    // Active set trace for step-by-step animation & table
    const tableSteps = [];
    let curSet = ['0'];
    tableSteps.push({
      step: 0,
      ch: null,
      before: ['0'],
      rawNext: ['0'],
      afterEps: ['0'],
      epsTriggered: false,
      moves: [],
    });

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const moves = [];
      const rawSet = new Set();
      curSet.forEach(st => {
        const targets = nfaStepSymbol(st, ch);
        if (targets.length === 0) {
          moves.push({ from: st, to: null, ch });
        } else {
          targets.forEach(t => {
            rawSet.add(t);
            moves.push({ from: st, to: t, ch });
          });
        }
      });
      const rawArr = Array.from(rawSet).sort();
      const closed = nfaEpsClosure(rawArr);
      tableSteps.push({
        step: i + 1,
        ch,
        before: [...curSet],
        rawNext: rawArr,
        afterEps: closed.set,
        epsTriggered: closed.epsUsed,
        moves,
      });
      curSet = closed.set;
    }

    // Build explicit computation tree for Shadow Clone Diagram (Lecture 3 p.2)
    // Nodes: { id, state, depth, labelFromParent, isEps, isDead, children, leadsToAccept }
    let nid = 0;
    function buildTree(state, depth, label, isEps) {
      const node = {
        id: nid++,
        state,
        depth,
        label,
        isEps,
        isDead: false,
        children: [],
        leadsToAccept: false,
      };

      // If at end of string, check accept (plus ε-clone at state 1 doesn't help accept directly, 0 is not accept, still show ε if desired)
      if (depth === str.length) {
        if (state === '1') {
          // Optional ε-clone to 0 at end
          const epsChild = {
            id: nid++,
            state: '0',
            depth,
            label: 'ε',
            isEps: true,
            isDead: false,
            children: [],
            leadsToAccept: false,
          };
          node.children.push(epsChild);
        }
        node.leadsToAccept = NFA_ACCEPT.has(state);
        return node;
      }

      const ch = str[depth];
      const nexts = nfaStepSymbol(state, ch);

      // If state === '1', it can ALSO ε-clone to '0' BEFORE reading ch!
      // In Shadow Clone style, when we arrive at '1', it immediately splits into:
      // 1) staying at 1 to read next char
      // 2) ε -> 0 to read next char
      if (state === '1' && !isEps) {
        // Stay at 1 -> read ch
        if (nexts.length === 0) {
          node.children.push({
            id: nid++, state: '✕', depth: depth + 1, label: ch, isEps: false, isDead: true, children: [], leadsToAccept: false,
          });
        } else {
          nexts.forEach(nx => node.children.push(buildTree(nx, depth + 1, ch, false)));
        }
        // ε-clone to 0, then 0 reads ch!
        const cloneZero = buildTree('0', depth, 'ε', true);
        node.children.push(cloneZero);
      } else {
        if (nexts.length === 0) {
          node.children.push({
            id: nid++, state: '✕', depth: depth + 1, label: ch, isEps: false, isDead: true, children: [], leadsToAccept: false,
          });
        } else {
          nexts.forEach(nx => node.children.push(buildTree(nx, depth + 1, ch, false)));
        }
      }

      node.leadsToAccept = node.children.some(c => c.leadsToAccept);
      return node;
    }

    const root = buildTree('0', 0, 'start', false);
    const accepted = curSet.some(s => NFA_ACCEPT.has(s));
    return { tableSteps, root, accepted };
  }

  const nfaState = {
    input: 'abaabb',
    trace: null,
    idx: 0,
    timer: null,
  };

  function renderNFADiagram() {
    const svg = document.getElementById('nfa-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'nfa');

    const step = nfaState.trace.tableSteps[nfaState.idx];
    const isFinal = nfaState.idx === nfaState.trace.tableSteps.length - 1;
    const activeStates = new Set(step.afterEps);

    const activeEdges = new Set();
    step.moves.forEach(m => {
      if (m.to) activeEdges.add(`${m.from}-${m.ch}-${m.to}`);
    });
    const epsActive = step.epsTriggered;

    // 0 at (130, 220), 1 at (130, 78), 2 at (300, 220), 3 at (460, 220)
    const edges = [
      { id: '0-a-1', d: 'M 108 198 C 66 170, 66 128, 108 100', lx: 64, ly: 148, lbl: 'a', eps: false },
      { id: '1-b-0', d: 'M 152 100 C 194 128, 194 170, 152 198', lx: 204, ly: 148, lbl: 'b, ε', eps: false, isBEps: true },
      { id: '0-b-2', d: 'M 158 220 L 268 220', lx: 214, ly: 202, lbl: 'b', eps: false },
      { id: '2-b-3', d: 'M 328 220 L 428 220', lx: 378, ly: 202, lbl: 'b', eps: false },
    ];

    edges.forEach(e => {
      const isAct = activeEdges.has(e.id) || (e.isBEps && epsActive);
      const useEpsColor = e.isBEps && epsActive && !activeEdges.has('1-b-0');
      drawEdge(svg, e.id, e.d, e.lx, e.ly, e.lbl, {
        cls: isAct ? (useEpsColor ? 'active-eps' : 'active-nfa') : '',
        eps: useEpsColor,
        marker: isAct ? (useEpsColor ? 'url(#nfa-arr-eps)' : 'url(#nfa-arr-nfa)') : 'url(#nfa-arr)',
      });
    });

    const nodes = [
      { id: '0', x: 130, y: 220, isStart: true, isAccept: false },
      { id: '1', x: 130, y: 78, isStart: false, isAccept: false },
      { id: '2', x: 300, y: 220, isStart: false, isAccept: false },
      { id: '3', x: 460, y: 220, isStart: false, isAccept: true },
    ];

    nodes.forEach(n => {
      let cls = '';
      if (activeStates.has(n.id)) {
        if (isFinal) {
          cls = NFA_ACCEPT.has(n.id) ? 'accepted' : 'active-nfa';
        } else if (n.id === '0' && epsActive && !step.rawNext.includes('0')) {
          cls = 'active-eps';
        } else {
          cls = 'active-nfa';
        }
      }
      drawState(svg, n.id, n.x, n.y, n.id, {
        r: 26,
        isStart: n.isStart,
        isAccept: n.isAccept,
        cls,
        startArrow: 'url(#nfa-arr)',
      });
    });
  }

  function renderNFATree() {
    const svg = document.getElementById('nfa-tree-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'tree');

    const root = nfaState.trace.root;
    // Assign x-positions via leaf counting
    let leafCounter = 0;
    const X_GAP = 64;
    const Y_GAP = 54;

    function layout(node, yRow) {
      node.yRow = yRow;
      if (node.children.length === 0) {
        node.xPos = leafCounter * X_GAP + 45;
        leafCounter++;
      } else {
        node.children.forEach(c => layout(c, yRow + 1));
        const first = node.children[0].xPos;
        const last = node.children[node.children.length - 1].xPos;
        node.xPos = (first + last) / 2;
      }
    }
    layout(root, 0);

    let maxRow = 0;
    function getMaxRow(n) {
      if (n.yRow > maxRow) maxRow = n.yRow;
      n.children.forEach(getMaxRow);
    }
    getMaxRow(root);

    const width = Math.max(480, leafCounter * X_GAP + 60);
    const height = (maxRow + 1) * Y_GAP + 48;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.style.minWidth = `${Math.min(width, 900)}px`;
    svg.style.height = `${Math.min(height, 460)}px`;

    // Draw edges then nodes
    function drawSubtreeEdges(node) {
      const px = node.xPos;
      const py = node.yRow * Y_GAP + 30;
      node.children.forEach(c => {
        const cx = c.xPos;
        const cy = c.yRow * Y_GAP + 30;
        const isWin = c.leadsToAccept;
        const color = c.isDead ? '#DC2626' : (isWin ? '#047857' : (c.isEps ? '#B45309' : '#697386'));
        const marker = c.isDead ? 'url(#tree-arr-rej)' : (isWin ? 'url(#tree-arr-acc)' : (c.isEps ? 'url(#tree-arr-eps)' : 'url(#tree-arr)'));

        const dx = cx - px;
        const dy = cy - py;
        const len = Math.hypot(dx, dy) || 1;
        const rStart = 16;
        const rEnd = 19;
        const x1 = px + (dx / len) * rStart;
        const y1 = py + (dy / len) * rStart;
        const x2 = cx - (dx / len) * rEnd;
        const y2 = cy - (dy / len) * rEnd;

        el('line', {
          x1, y1, x2, y2,
          stroke: color,
          'stroke-width': isWin ? '2.6' : '1.7',
          'stroke-dasharray': c.isEps ? '4 3' : 'none',
          'marker-end': marker,
        }, svg);

        const mx = (x1 + x2) / 2 + (dx >= 0 ? 10 : -10);
        const my = (y1 + y2) / 2;
        const t = el('text', {
          x: mx, y: my + 3,
          'text-anchor': 'middle',
          'font-family': 'JetBrains Mono, monospace',
          'font-size': '12',
          'font-weight': '700',
          fill: color,
        }, svg);
        t.textContent = c.label;

        drawSubtreeEdges(c);
      });
    }

    function drawSubtreeNodes(node) {
      const x = node.xPos;
      const y = node.yRow * Y_GAP + 30;
      const isWinLeaf = node.depth === nfaState.input.length && NFA_ACCEPT.has(node.state);
      const isCurrentDepth = node.depth === nfaState.idx;

      if (node.isDead) {
        el('circle', { cx: x, cy: y, r: 13, fill: '#FEF2F2', stroke: '#DC2626', 'stroke-width': '1.8' }, svg);
        const t = el('text', { x, y: y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#B91C1C', 'font-weight': '700', 'font-size': '13' }, svg);
        t.textContent = '✕';
      } else {
        const fill = isWinLeaf ? '#ECFDF5' : (isCurrentDepth ? '#F5F1FF' : '#FFFFFF');
        const stroke = isWinLeaf ? '#047857' : (node.leadsToAccept ? '#047857' : (isCurrentDepth ? '#7C3AED' : '#171A21'));
        el('circle', { cx: x, cy: y, r: 16, fill, stroke, 'stroke-width': (isWinLeaf || isCurrentDepth) ? '2.6' : '1.8' }, svg);
        if (NFA_ACCEPT.has(node.state)) {
          el('circle', { cx: x, cy: y, r: 12, fill: 'none', stroke, 'stroke-width': '1.5' }, svg);
        }
        const t = el('text', {
          x, y: y + 1,
          'text-anchor': 'middle',
          'dominant-baseline': 'central',
          'font-family': 'JetBrains Mono, monospace',
          'font-size': '13',
          'font-weight': '700',
          fill: isWinLeaf ? '#047857' : '#171A21',
        }, svg);
        t.textContent = node.state;
      }
      node.children.forEach(drawSubtreeNodes);
    }

    drawSubtreeEdges(root);
    drawSubtreeNodes(root);
  }

  function renderNFATable() {
    const tbl = document.getElementById('nfa-trace-table');
    const steps = nfaState.trace.tableSteps;
    let html = `
      <thead>
        <tr>
          <th style="width:76px;">ขั้นที่</th>
          <th style="width:92px;">อักขระที่อ่าน</th>
          <th>การแตกเส้นทาง (Transitions)</th>
          <th>Active States (รวม ε-closure)</th>
        </tr>
      </thead>
      <tbody>
    `;

    steps.forEach((s, i) => {
      const isCur = i === nfaState.idx;
      const isLastAcc = i === steps.length - 1 && nfaState.trace.accepted;
      const rowCls = isLastAcc ? 'accept-row' : (isCur ? 'active-row' : '');

      let detail = 'เริ่มต้นที่ state 0';
      if (i > 0) {
        if (s.moves.length === 0) {
          detail = '<span style="color:var(--reject-accent);">ไม่มีร่างเหลืออยู่แล้ว (∅)</span>';
        } else {
          detail = s.moves.map(m => {
            if (!m.to) return `<span class="mono" style="color:var(--reject-accent);">${m.from} —${m.ch}→ ✕ (ตาย)</span>`;
            const extra = m.to === '1' ? ` <span class="mono" style="color:var(--eps-accent); font-weight:700;">—ε→ 0</span>` : '';
            return `<span class="mono">${m.from} —${m.ch}→ <strong>${m.to}</strong>${extra}</span>`;
          }).join('<br>');
        }
      }

      const setStr = s.afterEps.length > 0 ? `{ ${s.afterEps.join(', ')} }` : '∅ (ตายหมด)';
      html += `
        <tr class="${rowCls}">
          <td class="mono">${i}</td>
          <td class="mono" style="font-weight:700; text-align:center;">${s.ch || 'Start'}</td>
          <td>${detail}</td>
          <td class="mono" style="font-weight:700;">${setStr}</td>
        </tr>
      `;
    });

    html += '</tbody>';
    tbl.innerHTML = html;
  }

  function renderNFAPanel() {
    renderNFADiagram();
    renderNFATree();
    renderNFATable();

    // Tape
    const tape = document.getElementById('nfa-tape');
    tape.innerHTML = '';
    if (nfaState.input.length === 0) {
      tape.innerHTML = '<span class="mono" style="color:var(--ink-muted);">ε (สตริงว่าง)</span>';
    } else {
      for (let i = 0; i < nfaState.input.length; i++) {
        const c = document.createElement('span');
        c.className = 'tape-cell';
        if (i < nfaState.idx - 1) c.classList.add('done');
        else if (i === nfaState.idx - 1) c.classList.add('current-nfa');
        c.textContent = nfaState.input[i];
        tape.appendChild(c);
      }
    }

    // Narration
    const nar = document.getElementById('nfa-narration');
    const step = nfaState.trace.tableSteps[nfaState.idx];
    const total = nfaState.trace.tableSteps.length - 1;
    const isFinal = nfaState.idx === total;
    const setText = step.afterEps.length ? `{ ${step.afterEps.join(', ')} }` : '∅ (ตายหมด)';

    let badgeHtml = `<span class="badge nfa">ขั้นที่ ${nfaState.idx} / ${total}</span>`;
    let desc = '';
    if (nfaState.idx === 0) {
      desc = `เริ่มต้นมี 1 ร่างที่ state <strong>0</strong> (ไม่มีเส้น ε ออกจาก 0) — กด <strong>"ก้าวถัดไป →"</strong> เพื่อดูการแยกร่าง`;
    } else if (step.moves.length === 0) {
      desc = `ไม่เหลือร่างใดๆ ในระบบแล้ว อ่าน <span class="inline-code">${step.ch}</span> ต่อไม่ได้`;
    } else {
      const parts = step.moves.map(m =>
        m.to ? `<strong>${m.from}</strong> —${m.ch}→ <strong>${m.to}</strong>` : `<strong>${m.from}</strong> ไม่มีทางไปต่อ (ตาย ✕)`
      );
      desc = `อ่าน <span class="inline-code">${step.ch}</span>: ${parts.join(' · ')}`;
      if (step.epsTriggered) {
        desc += ` <strong style="color:var(--eps-accent);">+ แตกเงาตามเส้น ε จาก 1 → 0 ทันที!</strong>`;
      }
    }

    if (isFinal) {
      badgeHtml = nfaState.trace.accepted
        ? '<span class="badge accept">ผลลัพธ์: ACCEPT ✓</span>'
        : '<span class="badge reject">ผลลัพธ์: REJECT ✕</span>';
      desc += nfaState.trace.accepted
        ? `<br><strong style="color:var(--accept-accent);">มีร่างที่หยุดอยู่ที่ accept state 3 (3 ∈ ${setText}) → ACCEPT!</strong>`
        : `<br><strong style="color:var(--reject-accent);">ไม่มีร่างใดหยุดที่ state 3 เลย (${setText}) → REJECT!</strong>`;
    }

    nar.innerHTML = `
      <div class="step-narration-title">
        <span>Active States: <span class="mono">${setText}</span></span>
        ${badgeHtml}
      </div>
      <div style="font-size:0.89rem; color:var(--ink-secondary);">${desc}</div>
    `;

    document.getElementById('nfa-prev-btn').disabled = nfaState.idx === 0;
    document.getElementById('nfa-next-btn').disabled = isFinal;
  }

  function loadNFAString(raw) {
    stopNFAPlay();
    const cleaned = raw.toLowerCase().replace(/[^ab]/g, '').slice(0, 10);
    nfaState.input = cleaned;
    document.getElementById('nfa-input').value = cleaned;
    nfaState.trace = traceNFA(cleaned);
    nfaState.idx = 0;
    renderNFAPanel();
  }

  function stopNFAPlay() {
    if (nfaState.timer) {
      clearInterval(nfaState.timer);
      nfaState.timer = null;
      document.getElementById('nfa-play-btn').textContent = 'เล่นอัตโนมัติ';
    }
  }

  document.getElementById('nfa-load-btn').addEventListener('click', () => loadNFAString(document.getElementById('nfa-input').value));
  document.getElementById('nfa-input').addEventListener('keydown', e => { if (e.key === 'Enter') loadNFAString(e.target.value); });
  document.getElementById('nfa-prev-btn').addEventListener('click', () => { stopNFAPlay(); if (nfaState.idx > 0) { nfaState.idx--; renderNFAPanel(); } });
  document.getElementById('nfa-next-btn').addEventListener('click', () => { stopNFAPlay(); if (nfaState.idx < nfaState.trace.tableSteps.length - 1) { nfaState.idx++; renderNFAPanel(); } });
  document.getElementById('nfa-reset-btn').addEventListener('click', () => { stopNFAPlay(); nfaState.idx = 0; renderNFAPanel(); });
  document.getElementById('nfa-play-btn').addEventListener('click', () => {
    if (nfaState.timer) { stopNFAPlay(); return; }
    if (nfaState.idx >= nfaState.trace.tableSteps.length - 1) { nfaState.idx = 0; renderNFAPanel(); }
    document.getElementById('nfa-play-btn').textContent = 'หยุดเล่น';
    nfaState.timer = setInterval(() => {
      if (nfaState.idx < nfaState.trace.tableSteps.length - 1) { nfaState.idx++; renderNFAPanel(); }
      else stopNFAPlay();
    }, 850);
  });
  document.getElementById('nfa-preset-main').addEventListener('click', () => loadNFAString('abaabb'));
  document.getElementById('nfa-preset-trap').addEventListener('click', () => loadNFAString('abbbb'));
  document.getElementById('nfa-preset-abbb').addEventListener('click', () => loadNFAString('abbb'));

  // Toggle Tree vs Table
  document.querySelectorAll('[data-nfa-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.nfaView;
      document.querySelectorAll('[data-nfa-view]').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('nfa-view-tree').style.display = mode === 'tree' ? 'block' : 'none';
      document.getElementById('nfa-view-table').style.display = mode === 'table' ? 'block' : 'none';
    });
  });

  // NFA Question 2 Practice Grid
  const NFA_Q2_ITEMS = [
    { str: 'bb', ans: 'accept', why: 'เดินตรงๆ: 0 —b→ 2 —b→ 3 (Accept)!' },
    { str: 'abb', ans: 'accept', why: '0 —a→ 1 —ε→ 0 —b→ 2 —b→ 3 (Accept) — แบ่งเป็น [a] + [bb]' },
    { str: 'aaab', ans: 'reject', why: 'จบที่ {0, 2} — ลงท้ายด้วย b แค่ตัวเดียว ไปไม่ถึง state 3 (Reject)' },
    { str: 'aabab', ans: 'reject', why: 'จบที่ {0, 2} — ลงท้ายด้วย ab ไม่ใช่ bb (Reject)' },
    { str: 'ababb', ans: 'accept', why: '0 —a→ 1 —b→ 0 —a→ 1 —ε→ 0 —b→ 2 —b→ 3 (Accept) — แบ่งเป็น [ab][a] + [bb]' },
    { str: 'abbbb', ans: 'reject', why: 'ข้อกับดัก! Active set: {0} → {0,1} → {0,2} → {2,3} → {3} → ∅ (ตายหมด!) เพราะหลัง ab เหลือ bbb ซึ่งเกิน bb!' },
  ];

  function buildNFAQ2() {
    const grid = document.getElementById('nfa-q2-grid');
    grid.innerHTML = '';
    NFA_Q2_ITEMS.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'q-item';
      card.innerHTML = `
        <div class="q-top">
          <span class="q-string">${item.str}${item.str === 'abbbb' ? ' <span class="badge warn" style="font-size:0.7rem;">ระวังกับดัก</span>' : ''}</span>
          <div class="q-choices">
            <button class="choice-btn" data-pick="accept">accept</button>
            <button class="choice-btn" data-pick="reject">reject</button>
            <button class="btn btn-sm" data-sim="${item.str}">ดูภาพ</button>
          </div>
        </div>
        <div class="q-feedback">${item.why}</div>
      `;
      card.querySelectorAll('.choice-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const pick = btn.dataset.pick;
          const ok = pick === item.ans;
          solvedTracker.nfa[item.str] = ok;
          updateGlobalProgress();
          card.classList.remove('correct', 'wrong');
          card.classList.add(ok ? 'correct' : 'wrong');
          card.querySelectorAll('.choice-btn').forEach(b => b.classList.remove('picked-accept', 'picked-reject'));
          btn.classList.add(pick === 'accept' ? 'picked-accept' : 'picked-reject');
          const fb = card.querySelector('.q-feedback');
          fb.innerHTML = `<strong>${ok ? 'ถูกต้อง! ' : `ยังไม่ถูก (เฉลย: ${item.ans}) — `}</strong>${item.why}`;
          fb.classList.add('show');
        });
      });
      card.querySelector('[data-sim]').addEventListener('click', () => {
        loadNFAString(item.str);
        document.getElementById('nfa-svg').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      grid.appendChild(card);
    });
  }

  document.getElementById('nfa-reveal-all').addEventListener('click', () => {
    document.querySelectorAll('#nfa-q2-grid .q-item').forEach((card, i) => {
      const item = NFA_Q2_ITEMS[i];
      card.classList.remove('wrong');
      card.classList.add('correct');
      card.querySelectorAll('.choice-btn').forEach(b => {
        b.classList.remove('picked-accept', 'picked-reject');
        if (b.dataset.pick === item.ans) {
          b.classList.add(item.ans === 'accept' ? 'picked-accept' : 'picked-reject');
        }
      });
      const fb = card.querySelector('.q-feedback');
      fb.innerHTML = `<strong>เฉลย: ${item.ans}</strong> — ${item.why}`;
      fb.classList.add('show');
    });
  });

  document.getElementById('nfa-clear-all').addEventListener('click', () => {
    solvedTracker.nfa = {};
    updateGlobalProgress();
    buildNFAQ2();
  });

  /* ========================================================================
     PART 3: HOMEWORK #1 VISUALIZERS
     ======================================================================== */

  // --- Problem 1(a): Graph Degree Visualizer ---
  const p1aState = { n: 4, hasZero: false };

  function renderP1a() {
    const svg = document.getElementById('p1a-svg');
    svg.innerHTML = '';
    const n = p1aState.n;
    document.getElementById('p1a-n-val').textContent = n;

    // Position n nodes in a circle on the left, pigeonholes on the right
    const cx = 125, cy = 130, rad = 76;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
      pts.push({ x: cx + rad * Math.cos(ang), y: cy + rad * Math.sin(ang) });
    }

    // Build edges
    const edges = [];
    if (!p1aState.hasZero) {
      // Node 0 connects to ALL others (deg = n-1), plus 1-2 if n>=4
      for (let i = 1; i < n; i++) edges.push([0, i]);
      if (n >= 4) edges.push([1, 2]);
      if (n >= 5) edges.push([2, 3]);
    } else {
      // Node 0 is isolated (deg = 0)! Connect others among themselves
      if (n >= 3) edges.push([1, 2]);
      if (n >= 4) { edges.push([2, 3]); }
      if (n >= 5) { edges.push([3, 4]); edges.push([1, 3]); }
    }

    const deg = Array(n).fill(0);
    edges.forEach(([u, v]) => {
      deg[u]++; deg[v]++;
      el('line', {
        x1: pts[u].x, y1: pts[u].y, x2: pts[v].x, y2: pts[v].y,
        stroke: '#697386', 'stroke-width': '2.2',
      }, svg);
    });

    // Find a duplicate degree pair
    const counts = {};
    let dupDeg = null;
    deg.forEach(d => { counts[d] = (counts[d] || 0) + 1; if (counts[d] >= 2 && dupDeg === null) dupDeg = d; });

    pts.forEach((p, i) => {
      const isDup = deg[i] === dupDeg;
      el('circle', {
        cx: p.x, cy: p.y, r: 20,
        fill: isDup ? '#ECFDF5' : '#FFFFFF',
        stroke: isDup ? '#047857' : '#171A21',
        'stroke-width': isDup ? '3' : '2',
      }, svg);
      const t = el('text', {
        x: p.x, y: p.y + 1,
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-family': 'JetBrains Mono, monospace', 'font-size': '12', 'font-weight': '700',
        fill: isDup ? '#047857' : '#171A21',
      }, svg);
      t.textContent = `d=${deg[i]}`;
    });

    // Draw Pigeonholes on right side
    const title = el('text', { x: 246, y: 34, 'font-size': '13', 'font-weight': '700', fill: '#171A21' }, svg);
    title.textContent = `รังที่เป็นไปได้ (${n - 1} ค่า)`;

    const allowed = p1aState.hasZero
      ? Array.from({ length: n - 1 }, (_, i) => i)
      : Array.from({ length: n - 1 }, (_, i) => i + 1);
    const forbidden = p1aState.hasZero ? n - 1 : 0;

    allowed.forEach((val, idx) => {
      const y = 52 + idx * 38;
      const hit = counts[val] || 0;
      el('rect', {
        x: 246, y, width: 196, height: 30, rx: 6,
        fill: hit >= 2 ? '#ECFDF5' : '#FFFFFF',
        stroke: hit >= 2 ? '#047857' : '#CCC5B8',
        'stroke-width': hit >= 2 ? '2' : '1.4',
      }, svg);
      const lb = el('text', {
        x: 256, y: y + 19,
        'font-family': 'JetBrains Mono, monospace', 'font-size': '11.5', 'font-weight': '700',
        fill: hit >= 2 ? '#047857' : '#434B59',
      }, svg);
      lb.textContent = `deg = ${val} (${hit} node${hit >= 2 ? ' ✓ซ้ำ!' : ''})`;
    });

    const fy = 52 + allowed.length * 38 + 4;
    el('rect', { x: 246, y: fy, width: 196, height: 28, rx: 6, fill: '#FEF2F2', stroke: '#FECACA', 'stroke-dasharray': '4 3' }, svg);
    const ft = el('text', {
      x: 256, y: fy + 18,
      'font-family': 'JetBrains Mono, monospace', 'font-size': '11.5', 'font-weight': '700', fill: '#B91C1C',
    }, svg);
    ft.textContent = `deg = ${forbidden} (เกิดไม่ได้!)`;

    document.getElementById('p1a-caption').innerHTML = p1aState.hasZero
      ? `กรณีมี node โดดเดี่ยว (deg = 0): ไม่มีใครเชื่อมครบ ${n - 1} ได้ → เหลือรังแค่ {0..${n - 2}} จำนวน <strong>${n - 1} รัง</strong> แต่นกมี <strong>${n} ตัว</strong> → ซ้ำกันที่ d=${dupDeg}!`
      : `กรณีมี node เชื่อมครบ (deg = ${n - 1}): ไม่มีใครโดดเดี่ยว (deg = 0) ได้ → เหลือรังแค่ {1..${n - 1}} จำนวน <strong>${n - 1} รัง</strong> แต่นกมี <strong>${n} ตัว</strong> → ซ้ำกันที่ d=${dupDeg}!`;
  }

  document.querySelectorAll('[data-p1a-n]').forEach(btn => {
    btn.addEventListener('click', () => {
      p1aState.n = Number(btn.dataset.p1aN);
      document.querySelectorAll('[data-p1a-n]').forEach(b => b.classList.toggle('btn-primary', b === btn));
      renderP1a();
    });
  });
  document.getElementById('p1a-toggle-case').addEventListener('click', () => {
    p1aState.hasZero = !p1aState.hasZero;
    renderP1a();
  });

  // --- Problem 1(b): Prefix-Free Trie Visualizer ---
  function renderP1b(n) {
    const svg = document.getElementById('p1b-svg');
    svg.innerHTML = '';
    document.getElementById('p1b-n-badge').textContent = `n = ${n}`;

    const words = [];
    for (let i = 0; i < n; i++) words.push('a'.repeat(i) + 'b');
    document.getElementById('p1b-set-text').textContent = `L_${n} = { ${words.join(', ')} }`;

    // Draw right-leaning comb Trie: spine goes right-down along 'a', each node branches left-down on 'b' to a leaf!
    const stepX = Math.min(68, 340 / Math.max(n, 2));
    const startX = 48;
    const spineY = 58;
    const leafY = 175;

    for (let i = 0; i < n; i++) {
      const x = startX + i * stepX;
      // Edge to next spine node (a)
      if (i < n - 1) {
        el('line', { x1: x + 14, y1: spineY, x2: x + stepX - 14, y2: spineY, stroke: '#434B59', 'stroke-width': '2' }, svg);
        const ta = el('text', { x: x + stepX / 2, y: spineY - 8, 'text-anchor': 'middle', 'font-family': 'JetBrains Mono', 'font-size': '12', 'font-weight': '700', fill: '#1D4ED8' }, svg);
        ta.textContent = 'a';
      }
      // Edge down to leaf (b)
      el('line', { x1: x, y1: spineY + 14, x2: x, y2: leafY - 22, stroke: '#0F766E', 'stroke-width': '2.2' }, svg);
      const tb = el('text', { x: x + 12, y: (spineY + leafY) / 2, 'font-family': 'JetBrains Mono', 'font-size': '12', 'font-weight': '700', fill: '#0F766E' }, svg);
      tb.textContent = 'b';

      // Spine node
      el('circle', { cx: x, cy: spineY, r: 14, fill: '#FFFFFF', stroke: '#171A21', 'stroke-width': '1.8' }, svg);
      const ts = el('text', { x, y: spineY + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': 'JetBrains Mono', 'font-size': '11', 'font-weight': '600', fill: '#697386' }, svg);
      ts.textContent = i === 0 ? 'ε' : `a${i}`;

      // Leaf pill (word in L_n)
      const w = words[i];
      const pw = Math.max(38, w.length * 9 + 14);
      el('rect', { x: x - pw / 2, y: leafY - 16, width: pw, height: 32, rx: 8, fill: '#ECFDF5', stroke: '#047857', 'stroke-width': '2.2' }, svg);
      const tw = el('text', { x, y: leafY + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': 'JetBrains Mono', 'font-size': '12', 'font-weight': '700', fill: '#047857' }, svg);
      tw.textContent = w;
    }

    const note = el('text', { x: 230, y: 228, 'text-anchor': 'middle', 'font-size': '12.5', fill: '#434B59', 'font-weight': '600' }, svg);
    note.textContent = `ทุกคำอยู่ปลายกิ่งสีเขียวทั้งหมด → ไม่มีคำใดเป็น prefix ของคำอื่นเลย!`;
  }

  document.getElementById('p1b-slider').addEventListener('input', e => renderP1b(Number(e.target.value)));

  // --- Problem 1(c): Odd Sum Geometric Blocks ---
  const ODD_PALETTE = [
    { bg: '#DBEAFE', fg: '#1E40AF' },
    { bg: '#CCFBF1', fg: '#115E59' },
    { bg: '#FEF3C7', fg: '#92400E' },
    { bg: '#EDE9FE', fg: '#5B21B6' },
    { bg: '#FCE7F3', fg: '#9D174D' },
    { bg: '#D1FAE5', fg: '#065F46' },
  ];

  function renderP1c(layers) {
    const n = 2 * layers - 1;
    document.getElementById('p1c-badge').textContent = `n = ${n} (${layers} ชั้น)`;
    const grid = document.getElementById('p1c-blocks');
    grid.style.gridTemplateColumns = `repeat(${layers}, 34px)`;
    grid.innerHTML = '';

    for (let r = 0; r < layers; r++) {
      for (let c = 0; c < layers; c++) {
        const layerIdx = Math.max(r, c);
        const pal = ODD_PALETTE[layerIdx % ODD_PALETTE.length];
        const cell = document.createElement('div');
        cell.className = 'odd-cell';
        cell.style.background = pal.bg;
        cell.style.color = pal.fg;
        cell.textContent = 2 * layerIdx + 1;
        grid.appendChild(cell);
      }
    }

    const terms = Array.from({ length: layers }, (_, i) => 2 * i + 1).join(' + ');
    document.getElementById('p1c-eq').textContent = `${terms} = ((${n} + 1) / 2)² = ${layers}² = ${layers * layers}`;
  }

  document.getElementById('p1c-slider').addEventListener('input', e => renderP1c(Number(e.target.value)));

  // --- Problem 2(a): Step-by-step DFA drawing + String Tester ---
  const P2A_TRANS = {
    q1: { '0': 'q4', '1': 'q2' },
    q2: { '0': 'q1', '1': 'q3' },
    q3: { '0': 'q3', '1': 'q3' },
    q4: { '0': 'q3', '1': 'q1' },
  };
  const P2A_ACCEPT = new Set(['q2', 'q4']);
  let p2aCurrentStep = 4;
  let p2aHighlightState = null;
  let p2aHighlightAccept = false;

  function renderP2a(step) {
    p2aCurrentStep = step;
    const svg = document.getElementById('p2a-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'p2a');

    // Layout: q1 (110, 90), q2 (310, 90), q4 (110, 235), q3 (310, 235)
    if (step >= 3) {
      drawEdge(svg, 'p2a-q1-0', 'M 98 118 Q 76 162 98 207', 66, 164, '0', { stroke: '#1D4ED8', marker: 'url(#p2a-arr-dfa)', labelColor: '#1D4ED8' });
      drawEdge(svg, 'p2a-q2-0', 'M 282 104 Q 210 124 138 104', 210, 122, '0', { stroke: '#1D4ED8', marker: 'url(#p2a-arr-dfa)', labelColor: '#1D4ED8' });
      drawEdge(svg, 'p2a-q4-0', 'M 138 235 L 278 235', 210, 254, '0', { stroke: '#1D4ED8', marker: 'url(#p2a-arr-dfa)', labelColor: '#1D4ED8' });
      drawEdge(svg, 'p2a-q3-0', 'M 336 220 C 398 190, 398 280, 336 250', 402, 235, step >= 4 ? '0, 1' : '0', { stroke: step >= 4 ? '#171A21' : '#1D4ED8', marker: step >= 4 ? 'url(#p2a-arr)' : 'url(#p2a-arr-dfa)' });
    }
    if (step >= 4) {
      drawEdge(svg, 'p2a-q1-1', 'M 138 76 Q 210 56 282 76', 210, 56, '1', { stroke: '#0F766E', marker: 'url(#p2a-arr-hw)', labelColor: '#0F766E' });
      drawEdge(svg, 'p2a-q2-1', 'M 310 118 L 310 205', 328, 164, '1', { stroke: '#0F766E', marker: 'url(#p2a-arr-hw)', labelColor: '#0F766E' });
      drawEdge(svg, 'p2a-q4-1', 'M 122 207 Q 144 162 122 118', 152, 164, '1', { stroke: '#0F766E', marker: 'url(#p2a-arr-hw)', labelColor: '#0F766E' });
    }

    const stCls = (id) => (step >= 4 && p2aHighlightState === id) ? (p2aHighlightAccept ? 'accepted' : 'rejected') : '';
    drawState(svg, 'q1', 110, 90, 'q1', { isStart: step >= 2, isAccept: false, cls: stCls('q1'), startArrow: 'url(#p2a-arr)' });
    drawState(svg, 'q2', 310, 90, 'q2', { isStart: false, isAccept: step >= 2, cls: stCls('q2') });
    drawState(svg, 'q4', 110, 235, 'q4', { isStart: false, isAccept: step >= 2, cls: stCls('q4') });
    drawState(svg, 'q3', 310, 235, 'q3', { isStart: false, isAccept: false, cls: stCls('q3') });

    const notes = {
      1: 'ขั้นที่ 1: วาดวงกลมของ state ทั้ง 4 ตัวจาก Q = {q1, q2, q3, q4} วางเป็นสี่เหลี่ยมให้เส้นไม่ตัดกัน',
      2: 'ขั้นที่ 2: เติมลูกศร Start เข้า q1 (q0 = q1) และวาดวงกลมซ้อน 2 ชั้นที่ q2, q4 (F = {q2, q4})',
      3: 'ขั้นที่ 3: ลากลูกศรสำหรับตัวอักษร "0" (สีน้ำเงิน) ครบทุก state: q1→q4, q2→q1, q3→q3, q4→q3',
      4: 'ขั้นที่ 4 (เสร็จสมบูรณ์!): เติมลูกศร "1" (สีเขียว) ครบทุก state: q1→q2, q2→q3, q3→q3, q4→q1',
    };
    document.getElementById('p2a-step-note').textContent = notes[step];
  }

  function runP2aTest(raw) {
    const cleaned = raw.replace(/[^01]/g, '').slice(0, 10);
    document.getElementById('p2a-input').value = cleaned;
    let cur = 'q1';
    const seq = ['q1'];
    for (const ch of cleaned) {
      cur = P2A_TRANS[cur][ch];
      seq.push(cur);
    }
    const ok = P2A_ACCEPT.has(cur);
    p2aHighlightState = cur;
    p2aHighlightAccept = ok;
    document.querySelectorAll('[data-p2a-step]').forEach(b => b.classList.toggle('btn-primary', b.dataset.p2aStep === '4'));
    renderP2a(4);
    const out = document.getElementById('p2a-trace-out');
    out.style.color = ok ? 'var(--accept-accent)' : 'var(--reject-accent)';
    out.textContent = `"${cleaned || 'ε'}": ${seq.join(' → ')} → ${ok ? 'ACCEPT ✓' : 'REJECT ✕'}`;
  }

  document.querySelectorAll('[data-p2a-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      p2aHighlightState = null;
      document.querySelectorAll('[data-p2a-step]').forEach(b => b.classList.remove('btn-primary'));
      btn.classList.add('btn-primary');
      renderP2a(Number(btn.dataset.p2aStep));
    });
  });
  document.getElementById('p2a-run-btn').addEventListener('click', () => runP2aTest(document.getElementById('p2a-input').value));
  document.getElementById('p2a-input').addEventListener('keydown', e => { if (e.key === 'Enter') runP2aTest(e.target.value); });
  document.querySelectorAll('[data-p2a-sample]').forEach(btn => {
    btn.addEventListener('click', () => runP2aTest(btn.dataset.p2aSample));
  });

  // --- Problem 2(b): Interactive Diagram <-> Table Highlight ---
  let p2bSelected = null;

  function renderP2b() {
    const svg = document.getElementById('p2b-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'p2b');

    // Layout matches PDF: q1 top-left (135, 92), q2 top-right (310, 92), q3 bottom-left (135, 235), q4 bottom-right (310, 235)
    const edges = [
      { from: 'q1', d: 'M 122 66 C 102 18, 168 18, 148 66', lx: 135, ly: 20, lbl: 'a' },
      { from: 'q1', d: 'M 162 84 Q 222 64 282 84', lx: 222, ly: 66, lbl: 'b' },
      { from: 'q2', d: 'M 284 106 Q 198 134 150 212', lx: 202, ly: 136, lbl: 'a' },
      { from: 'q2', d: 'M 322 118 Q 340 164 322 208', lx: 348, ly: 164, lbl: 'b' },
      { from: 'q3', d: 'M 122 208 Q 104 164 122 118', lx: 96, ly: 164, lbl: 'b' },
      { from: 'q3', d: 'M 160 220 Q 244 192 294 114', lx: 244, ly: 192, lbl: 'a' },
      { from: 'q4', d: 'M 282 246 Q 222 266 162 246', lx: 222, ly: 268, lbl: 'a' },
      { from: 'q4', d: 'M 336 220 C 392 196, 392 274, 336 250', lx: 396, ly: 235, lbl: 'b' },
    ];

    edges.forEach((e, idx) => {
      const hi = p2bSelected === e.from;
      drawEdge(svg, `p2b-${idx}`, e.d, e.lx, e.ly, e.lbl, {
        cls: hi ? 'active' : '',
        marker: hi ? 'url(#p2b-arr-dfa)' : 'url(#p2b-arr)',
      });
    });

    const nodes = [
      { id: 'q1', x: 135, y: 92, isStart: true, isAccept: true },
      { id: 'q2', x: 310, y: 92, isStart: false, isAccept: false },
      { id: 'q3', x: 135, y: 235, isStart: false, isAccept: false },
      { id: 'q4', x: 310, y: 235, isStart: false, isAccept: true },
    ];

    nodes.forEach(n => {
      const g = drawState(svg, n.id, n.x, n.y, n.id, {
        isStart: n.isStart,
        isAccept: n.isAccept,
        cls: p2bSelected === n.id ? 'active' : '',
        clickable: true,
        startArrow: 'url(#p2b-arr)',
      });
      g.addEventListener('click', () => {
        p2bSelected = p2bSelected === n.id ? null : n.id;
        syncP2b();
      });
    });
  }

  function syncP2b() {
    renderP2b();
    document.querySelectorAll('#p2b-table tbody tr').forEach(tr => {
      tr.classList.toggle('hi-row', tr.dataset.p2bState === p2bSelected);
    });
  }

  document.querySelectorAll('#p2b-table tbody tr').forEach(tr => {
    tr.addEventListener('click', () => {
      const st = tr.dataset.p2bState;
      p2bSelected = p2bSelected === st ? null : st;
      syncP2b();
    });
  });

  // --- Problem 3.1: Ends with 'aba' DFA ---
  const P3A_TRANS = {
    q0: { a: 'q1', b: 'q0' },
    q1: { a: 'q1', b: 'q2' },
    q2: { a: 'q3', b: 'q0' },
    q3: { a: 'q1', b: 'q2' },
  };

  function renderP3a(testStr = 'ababa') {
    const cleaned = testStr.toLowerCase().replace(/[^ab]/g, '');
    document.getElementById('p3a-input').value = cleaned;

    let cur = 'q0';
    const path = ['q0'];
    for (const ch of cleaned) {
      cur = P3A_TRANS[cur][ch];
      path.push(cur);
    }
    const ok = cur === 'q3';

    const svg = document.getElementById('p3a-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'p3a');

    // q0 (105, 130), q1 (255, 130), q2 (405, 130), q3 (555, 130)
    drawEdge(svg, 'q0-b', 'M 92 104 C 72 52, 138 52, 118 104', 105, 52, 'b', { marker: 'url(#p3a-arr)' });
    drawEdge(svg, 'q0-a', 'M 133 130 L 225 130', 178, 116, 'a', { marker: 'url(#p3a-arr)' });
    drawEdge(svg, 'q1-a', 'M 242 104 C 222 52, 288 52, 268 104', 255, 52, 'a', { marker: 'url(#p3a-arr)' });
    drawEdge(svg, 'q1-b', 'M 283 130 L 375 130', 328, 116, 'b', { marker: 'url(#p3a-arr)' });
    drawEdge(svg, 'q2-a', 'M 433 130 L 525 130', 478, 116, 'a', { marker: 'url(#p3a-arr)' });
    drawEdge(svg, 'q2-b', 'M 392 156 Q 255 212 118 156', 255, 198, 'b', { marker: 'url(#p3a-arr)' });
    // Crucial rollback edges from q3!
    drawEdge(svg, 'q3-b', 'M 542 156 Q 480 198 418 156', 480, 194, 'b', { stroke: '#B45309', marker: 'url(#p3a-arr-eps)', labelColor: '#B45309' });
    drawEdge(svg, 'q3-a', 'M 542 104 Q 405 26 268 104', 405, 42, 'a', { stroke: '#B45309', marker: 'url(#p3a-arr-eps)', labelColor: '#B45309' });

    const states = [
      { id: 'q0', x: 105, y: 130, isStart: true, isAccept: false },
      { id: 'q1', x: 255, y: 130, isStart: false, isAccept: false },
      { id: 'q2', x: 405, y: 130, isStart: false, isAccept: false },
      { id: 'q3', x: 555, y: 130, isStart: false, isAccept: true },
    ];
    states.forEach(s => {
      let cls = '';
      if (s.id === cur) cls = ok ? 'accepted' : 'rejected';
      drawState(svg, s.id, s.x, s.y, s.id, { isStart: s.isStart, isAccept: s.isAccept, cls, startArrow: 'url(#p3a-arr)' });
    });

    const res = document.getElementById('p3a-result');
    res.style.color = ok ? 'var(--accept-accent)' : 'var(--reject-accent)';
    res.innerHTML = `สตริง <span class="inline-code">${cleaned || 'ε'}</span>: ${path.join(' → ')} → <strong>${ok ? 'ACCEPT ✓ (ลงท้ายด้วย aba)' : 'REJECT ✕ (ไม่ได้ลงท้ายด้วย aba)'}</strong>`;
  }

  document.getElementById('p3a-run-btn').addEventListener('click', () => renderP3a(document.getElementById('p3a-input').value));
  document.getElementById('p3a-input').addEventListener('keydown', e => { if (e.key === 'Enter') renderP3a(e.target.value); });
  document.querySelectorAll('[data-p3a-sample]').forEach(btn => {
    btn.addEventListener('click', () => renderP3a(btn.dataset.p3aSample));
  });

  // --- Problem 3.2: Grid 2x3 DFA (odd 0s OR at most one 1) ---
  const p3bState = { mode: 'or', row: 0, col: 0, str: '' }; // row 0=E,1=O; col 0,1,2

  function renderP3b() {
    const svg = document.getElementById('p3b-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'p3b');

    const xs = [130, 290, 450];
    const ys = [95, 225];
    const rowNames = ['E', 'O'];
    const colNames = ['0', '1', '2+'];

    // Column & Row headers
    ['1 มี 0 ตัว', '1 มี 1 ตัว', '1 มี ≥2 ตัว'].forEach((lbl, c) => {
      const t = el('text', { x: xs[c], y: 30, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '700', fill: '#697386' }, svg);
      t.textContent = lbl;
    });
    ['0 คู่ (E)', '0 คี่ (O)'].forEach((lbl, r) => {
      const t = el('text', { x: 46, y: ys[r] + 4, 'text-anchor': 'middle', 'font-size': '12', 'font-weight': '700', fill: '#697386' }, svg);
      t.textContent = lbl;
    });

    // Vertical 0-arrows (swap row E <-> O)
    for (let c = 0; c < 3; c++) {
      const x = xs[c];
      drawEdge(svg, `v-down-${c}`, `M ${x - 10} ${ys[0] + 28} L ${x - 10} ${ys[1] - 30}`, x - 24, 160, '0', { stroke: '#1D4ED8', marker: 'url(#p3b-arr-dfa)', labelColor: '#1D4ED8' });
      drawEdge(svg, `v-up-${c}`, `M ${x + 10} ${ys[1] - 28} L ${x + 10} ${ys[0] + 30}`, x + 24, 160, '0', { stroke: '#1D4ED8', marker: 'url(#p3b-arr-dfa)', labelColor: '#1D4ED8' });
    }

    // Horizontal 1-arrows (col 0->1->2, self-loop at 2)
    for (let r = 0; r < 2; r++) {
      const y = ys[r];
      drawEdge(svg, `h-01-${r}`, `M ${xs[0] + 30} ${y} L ${xs[1] - 32} ${y}`, (xs[0] + xs[1]) / 2, y - 12, '1', { stroke: '#7C3AED', marker: 'url(#p3b-arr-nfa)', labelColor: '#7C3AED' });
      drawEdge(svg, `h-12-${r}`, `M ${xs[1] + 30} ${y} L ${xs[2] - 32} ${y}`, (xs[1] + xs[2]) / 2, y - 12, '1', { stroke: '#7C3AED', marker: 'url(#p3b-arr-nfa)', labelColor: '#7C3AED' });
      drawEdge(svg, `h-loop-${r}`, `M ${xs[2] + 26} ${y - 14} C ${xs[2] + 76} ${y - 42}, ${xs[2] + 76} ${y + 42}, ${xs[2] + 26} ${y + 14}`, xs[2] + 78, y, '1', { stroke: '#7C3AED', marker: 'url(#p3b-arr-nfa)', labelColor: '#7C3AED' });
    }

    function isAcc(r, c) {
      if (p3bState.mode === 'or') return r === 1 || c <= 1;
      return r === 1 && c <= 1;
    }

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const isCur = r === p3bState.row && c === p3bState.col;
        const acc = isAcc(r, c);
        let cls = '';
        if (isCur) cls = acc ? 'accepted' : 'rejected';
        drawState(svg, `g-${r}-${c}`, xs[c], ys[r], `${rowNames[r]},${colNames[c]}`, {
          r: 28,
          fontSize: 13,
          isStart: r === 0 && c === 0,
          startFrom: 'top',
          isAccept: acc,
          cls,
          startArrow: 'url(#p3b-arr)',
        });
      }
    }

    const curAcc = isAcc(p3bState.row, p3bState.col);
    const status = document.getElementById('p3b-status');
    status.style.color = curAcc ? 'var(--accept-accent)' : 'var(--reject-accent)';
    status.textContent = `สตริง: "${p3bState.str || 'ε'}" → อยู่ช่อง (${rowNames[p3bState.row]}, ${colNames[p3bState.col]}) → ${curAcc ? 'ACCEPT ✓' : 'REJECT ✕'}`;
  }

  document.getElementById('p3b-feed-0').addEventListener('click', () => {
    p3bState.str += '0';
    p3bState.row = 1 - p3bState.row;
    renderP3b();
  });
  document.getElementById('p3b-feed-1').addEventListener('click', () => {
    p3bState.str += '1';
    p3bState.col = Math.min(2, p3bState.col + 1);
    renderP3b();
  });
  document.getElementById('p3b-reset').addEventListener('click', () => {
    p3bState.str = ''; p3bState.row = 0; p3bState.col = 0;
    renderP3b();
  });
  document.querySelectorAll('[data-p3b-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      p3bState.mode = btn.dataset.p3bMode;
      document.querySelectorAll('[data-p3b-mode]').forEach(b => b.classList.toggle('active', b === btn));
      renderP3b();
    });
  });

  // --- Problem 3.3: Contains 'x' DFA ---
  function renderP3c() {
    const svg = document.getElementById('p3c-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'p3c');
    drawEdge(svg, 'q0-yz', 'M 137 82 C 117 28, 183 28, 163 82', 150, 28, 'y, z', { marker: 'url(#p3c-arr)' });
    drawEdge(svg, 'q0-x', 'M 178 108 L 298 108', 238, 92, 'x', { stroke: '#0F766E', marker: 'url(#p3c-arr-hw)', labelColor: '#0F766E' });
    drawEdge(svg, 'q1-xyz', 'M 317 82 C 297 28, 363 28, 343 82', 330, 28, 'x, y, z', { marker: 'url(#p3c-arr)' });
    drawState(svg, 'q0', 150, 108, 'q0', { isStart: true, isAccept: false, startArrow: 'url(#p3c-arr)' });
    drawState(svg, 'q1', 330, 108, 'q1', { isStart: false, isAccept: true, cls: 'accepted' });
  }

  // --- Problem 4(a): Product Construction Diagram ---
  function renderP4a() {
    const svg = document.getElementById('p4a-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'p4a');

    // Outer box for M = M1 x M2
    el('rect', { x: 24, y: 18, width: 412, height: 234, rx: 14, fill: '#F9F7F2', stroke: '#CCC5B8', 'stroke-width': '1.8', 'stroke-dasharray': '6 4' }, svg);
    const title = el('text', { x: 42, y: 42, 'font-family': 'JetBrains Mono', 'font-size': '13', 'font-weight': '700', fill: '#171A21' }, svg);
    title.textContent = 'DFA ใหม่ M = (Q1×Q2, Σ, δ, (q1,q2), F1×F2)';

    // M1 lane
    el('rect', { x: 52, y: 66, width: 254, height: 64, rx: 10, fill: '#EFF4FF', stroke: '#BFDBFE', 'stroke-width': '1.6' }, svg);
    const m1 = el('text', { x: 68, y: 88, 'font-size': '12.5', 'font-weight': '700', fill: '#1D4ED8' }, svg);
    m1.textContent = 'เครื่อง M1 (สำหรับภาษา A)';
    const m1s = el('text', { x: 68, y: 112, 'font-family': 'JetBrains Mono', 'font-size': '12.5', fill: '#1E3A8A' }, svg);
    m1s.textContent = 'r1  —a→  δ1(r1, a) ∈ F1 ?';

    // M2 lane
    el('rect', { x: 52, y: 150, width: 254, height: 64, rx: 10, fill: '#F5F1FF', stroke: '#DDD6FE', 'stroke-width': '1.6' }, svg);
    const m2 = el('text', { x: 68, y: 172, 'font-size': '12.5', 'font-weight': '700', fill: '#7C3AED' }, svg);
    m2.textContent = 'เครื่อง M2 (สำหรับภาษา B)';
    const m2s = el('text', { x: 68, y: 196, 'font-family': 'JetBrains Mono', 'font-size': '12.5', fill: '#4C1D95' }, svg);
    m2s.textContent = 'r2  —a→  δ2(r2, a) ∈ F2 ?';

    // AND gate box on right
    el('line', { x1: 306, y1: 98, x2: 342, y2: 126, stroke: '#047857', 'stroke-width': '2', 'marker-end': 'url(#p4a-arr-acc)' }, svg);
    el('line', { x1: 306, y1: 182, x2: 342, y2: 154, stroke: '#047857', 'stroke-width': '2', 'marker-end': 'url(#p4a-arr-acc)' }, svg);
    el('rect', { x: 346, y: 108, width: 74, height: 64, rx: 10, fill: '#ECFDF5', stroke: '#047857', 'stroke-width': '2' }, svg);
    const a1 = el('text', { x: 383, y: 134, 'text-anchor': 'middle', 'font-family': 'JetBrains Mono', 'font-size': '13', 'font-weight': '700', fill: '#047857' }, svg);
    a1.textContent = 'AND';
    const a2 = el('text', { x: 383, y: 154, 'text-anchor': 'middle', 'font-size': '11', 'font-weight': '700', fill: '#047857' }, svg);
    a2.textContent = 'F1 × F2';
  }

  // --- Problem 4(b): Complement Flip Interactive Diagram ---
  let p4bFlipped = false;

  function renderP4b() {
    const svg = document.getElementById('p4b-svg');
    svg.innerHTML = '';
    addArrowDefs(svg, 'p4b');

    drawEdge(svg, 'c-01', 'M 148 110 L 222 110', 185, 95, 'a', { marker: 'url(#p4b-arr)' });
    drawEdge(svg, 'c-12', 'M 278 110 L 352 110', 315, 95, 'b', { marker: 'url(#p4b-arr)' });
    drawEdge(svg, 'c-0l', 'M 107 84 C 87 34, 153 34, 133 84', 120, 34, 'b', { marker: 'url(#p4b-arr)' });
    drawEdge(svg, 'c-1l', 'M 237 84 C 217 34, 283 34, 263 84', 250, 34, 'a', { marker: 'url(#p4b-arr)' });
    drawEdge(svg, 'c-2l', 'M 367 84 C 347 34, 413 34, 393 84', 380, 34, 'a, b', { marker: 'url(#p4b-arr)' });

    const origAccept = new Set(['q2']);
    ['q0', 'q1', 'q2'].forEach((id, i) => {
      const x = 120 + i * 130;
      const isAcc = p4bFlipped ? !origAccept.has(id) : origAccept.has(id);
      drawState(svg, id, x, 110, id, {
        isStart: id === 'q0',
        isAccept: isAcc,
        cls: isAcc ? 'accepted' : '',
        startArrow: 'url(#p4b-arr)',
      });
    });

    document.getElementById('p4b-label').textContent = p4bFlipped
      ? "เครื่อง M' (สำหรับ Ā): F' = Q \\ F = { q0, q1 } — สลับวงกลม 2 ชั้นแล้ว!"
      : 'เครื่องเดิม M (สำหรับ A): F = { q2 }';
  }

  document.getElementById('p4b-flip-btn').addEventListener('click', () => {
    p4bFlipped = !p4bFlipped;
    renderP4b();
  });

  /* ========================================================================
     PART 4: MOCK EXAM RANDOM GENERATOR (4 DFA + 4 NFA)
     ======================================================================== */
  const mockPoolDFA = ['abab', 'baba', 'ababa', 'baab', 'abbab', 'babab', 'aaab', 'babb', 'ab', 'ba', 'ababb', 'bababa'];
  const mockPoolNFA = ['abbb', 'aaabb', 'babb', 'bbb', 'aababb', 'abaab', 'abbbb', 'aabb', 'ababbb', 'bbab', 'aaabbb', 'ababa'];
  let mockScore = 0;

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function generateMockExam() {
    mockScore = 0;
    document.getElementById('mock-score-badge').textContent = 'คะแนน: 0 / 8';
    const dfaSample = shuffle(mockPoolDFA).slice(0, 4).map(s => ({
      type: 'DFA',
      str: s,
      ans: traceDFA(s).accepted ? 'accept' : 'reject',
      seq: traceDFA(s).steps.map(x => x.state).join(' → '),
    }));
    const nfaSample = shuffle(mockPoolNFA).slice(0, 4).map(s => {
      const tr = traceNFA(s);
      const last = tr.tableSteps[tr.tableSteps.length - 1].afterEps;
      return {
        type: 'NFA',
        str: s,
        ans: tr.accepted ? 'accept' : 'reject',
        seq: `Active states สุดท้าย: ${last.length ? `{${last.join(', ')}}` : '∅'}`,
      };
    });

    const items = [...dfaSample, ...nfaSample];
    const grid = document.getElementById('mock-grid');
    grid.innerHTML = '';

    items.forEach(item => {
      const card = document.createElement('div');
      card.className = 'q-item';
      let answered = false;
      card.innerHTML = `
        <div class="q-top">
          <div>
            <span class="badge ${item.type === 'DFA' ? 'dfa' : 'nfa'}" style="margin-right:0.4rem;">${item.type}</span>
            <span class="q-string">${item.str}</span>
          </div>
          <div class="q-choices">
            <button class="choice-btn" data-pick="accept">accept</button>
            <button class="choice-btn" data-pick="reject">reject</button>
          </div>
        </div>
        <div class="q-feedback"></div>
      `;
      card.querySelectorAll('.choice-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (answered) return;
          answered = true;
          const pick = btn.dataset.pick;
          const ok = pick === item.ans;
          if (ok) mockScore++;
          document.getElementById('mock-score-badge').textContent = `คะแนน: ${mockScore} / 8`;
          card.classList.add(ok ? 'correct' : 'wrong');
          btn.classList.add(pick === 'accept' ? 'picked-accept' : 'picked-reject');
          const fb = card.querySelector('.q-feedback');
          fb.innerHTML = `<strong>${ok ? 'ถูกต้อง ✓' : `ผิด (เฉลย: ${item.ans}) ✕`}</strong> · ${item.seq}`;
          fb.classList.add('show');
        });
      });
      grid.appendChild(card);
    });
  }

  document.getElementById('mock-regen-btn').addEventListener('click', generateMockExam);

  // --- Homework #1 Quiz Practice (Problem 1–4) ---
  const HW_MOCK_QUESTIONS = [
    {
      tag: 'HW 1(a)',
      q: 'ในกราฟที่มี 8 node ค่า degree คู่ใดที่ไม่สามารถเกิดขึ้นพร้อมกันได้?',
      choices: ['0 และ 7', '1 และ 7', '0 และ 6'],
      ans: 0,
      why: 'ถ้ามี node ที่ degree = 7 แสดงว่าเชื่อมครบอีก 7 node ที่เหลือ จึงไม่มีทางมี node ที่ degree = 0 ได้ → เหลือรังแค่ 7 ค่าสำหรับ 8 node!',
    },
    {
      tag: 'HW 1(b)',
      q: 'เซตใดต่อไปนี้เป็น Prefix-Free Language ที่มีสมาชิก 3 ตัว?',
      choices: ['{ a, ab, abc }', '{ b, ab, aab }', '{ a, aa, b }'],
      ans: 1,
      why: '{ b, ab, aab } ไม่มีคำไหนเป็นส่วนหัวของอีกคำ (ตัว b ปิดท้ายเป็นป้ายหยุด) ส่วนข้ออื่น a เป็น prefix ของ ab และ aa!',
    },
    {
      tag: 'HW 1(c)',
      q: 'ในการพิสูจน์ Induction ของผลบวกเลขคี่ 1+3+...+k = ((k+1)/2)² ขั้นถัดไปต้องพิสูจน์สำหรับค่าใด?',
      choices: ['k + 1', 'k + 2', '2k + 1'],
      ans: 1,
      why: 'เพราะ k เป็นเลขคี่ เลขคี่ตัวถัดไปคือ k + 2 และต้องจัดรูปจากฝั่งซ้ายให้ได้ ((k + 3)/2)²!',
    },
    {
      tag: 'HW 2(b)',
      q: 'จากรูป DFA ใน Problem 2(b) เซตของ Accept states (F) คือข้อใด?',
      choices: ['{ q4 }', '{ q1, q4 }', '{ q2, q4 }'],
      ans: 1,
      why: 'q1 เป็นทั้ง Start state และวงกลม 2 ชั้น (Accept state) คู่กับ q4 ดังนั้น F = { q1, q4 }!',
    },
    {
      tag: 'HW 3.1',
      q: 'ใน DFA "ลงท้ายด้วย aba" เมื่ออยู่ที่ state q3 (ลงท้าย aba) แล้วอ่านตัว b ต้องเดินกลับไปที่ state ใด?',
      choices: ['q0 (เริ่มใหม่)', 'q1 (ลงท้าย a)', 'q2 (ลงท้าย ab)'],
      ans: 2,
      why: 'aba + b = abab ซึ่งลงท้ายด้วย ab จึงต้องถอยไป q2 เพื่อให้สตริงอย่าง ababa สามารถ accept ได้!',
    },
    {
      tag: 'HW 4(b)',
      q: 'การพิสูจน์ Complement ด้วยวิธีสลับ F\' = Q \\ F สามารถใช้ได้กับเครื่องแบบใด?',
      choices: ['DFA เท่านั้น', 'NFA เท่านั้น', 'ใช้ได้ทั้ง DFA และ NFA ตรงๆ'],
      ans: 0,
      why: 'ใช้ได้กับ DFA เท่านั้น! เพราะ DFA มีเส้นทางเดียวเสมอ (ถ้าใช้กับ NFA ตรงๆ จะผิดเพราะมีหลายร่างพร้อมกัน)',
    },
  ];

  function buildHWMockExam() {
    const grid = document.getElementById('hw-mock-grid');
    if (!grid) return;
    let hwScore = 0;
    document.getElementById('hw-mock-score').textContent = `คะแนน HW: 0 / ${HW_MOCK_QUESTIONS.length}`;
    grid.innerHTML = '';

    HW_MOCK_QUESTIONS.forEach(item => {
      const card = document.createElement('div');
      card.className = 'q-item';
      let done = false;
      const btns = item.choices.map((c, idx) => `<button class="choice-btn" data-idx="${idx}">${c}</button>`).join('');
      card.innerHTML = `
        <div style="display:flex; align-items:flex-start; gap:0.5rem;">
          <span class="badge hw" style="flex-shrink:0;">${item.tag}</span>
          <span style="font-size:0.9rem; font-weight:600; color:var(--ink-primary); line-height:1.45;">${item.q}</span>
        </div>
        <div class="q-choices" style="flex-wrap:wrap;">${btns}</div>
        <div class="q-feedback"></div>
      `;
      card.querySelectorAll('.choice-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (done) return;
          done = true;
          const picked = Number(btn.dataset.idx);
          const ok = picked === item.ans;
          if (ok) hwScore++;
          document.getElementById('hw-mock-score').textContent = `คะแนน HW: ${hwScore} / ${HW_MOCK_QUESTIONS.length}`;
          card.classList.add(ok ? 'correct' : 'wrong');
          btn.classList.add(ok ? 'picked-accept' : 'picked-reject');
          const fb = card.querySelector('.q-feedback');
          fb.innerHTML = `<strong>${ok ? 'ถูกต้อง ✓' : `เฉลย: ${item.choices[item.ans]}`}</strong> — ${item.why}`;
          fb.classList.add('show');
        });
      });
      grid.appendChild(card);
    });
  }

  /* ========================================================================
     INITIALIZE ALL VIEWS
     ======================================================================== */
  loadDFAString('abaabb');
  buildDFAQ2();
  loadNFAString('abaabb');
  buildNFAQ2();
  renderP1a();
  renderP1b(4);
  renderP1c(4);
  renderP2a(4);
  runP2aTest('100');
  syncP2b();
  renderP3a('ababa');
  renderP3b();
  renderP3c();
  renderP4a();
  renderP4b();
  generateMockExam();
  buildHWMockExam();
})();
