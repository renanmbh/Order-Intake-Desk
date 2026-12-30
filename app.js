/* The page: keeps the emails, asks rules.js what is true, and draws it. */
{
  const R = RULES, { companies, sender } = SAMPLE, KEY = 'order-intake-desk-1';
  const $ = id => document.getElementById(id);
  const esc = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const num = n => n.toLocaleString('en-CA', { maximumFractionDigits: 2 });
  const money = n => '$' + n.toLocaleString('en-CA', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const show = (field, v) => v === null || v === '' ? 'empty' : field === 'price' ? money(v) : field === 'shares' ? num(v) : v;
  const hasClaude = () => !!(window.claude && window.claude.use);

  /* An email as the desk keeps it: the AI's reading never changes, the values can. */
  function make({ id, from, firm, subject, text, reading, at, by }) {
    const clean = R.tidy(reading);
    return { id, from, firm, subject, text, at, reading: clean, isOrder: clean.isOrder, values: Object.fromEntries(R.FIELDS.map(f => [f.id, clean.fields[f.id].value])),
      confirmed: {}, asked: null, decision: null, log: [{ at, text: `Read by ${by}` }] };
  }
  function fresh() {
    const now = Date.now(), ago = h => now - h * 36e5;
    const emails = SAMPLE.emails.map(s => {
      const e = make({ ...s, at: ago(s.hours), by: 'Claude' });
      for (const [f, v] of Object.entries(s.fix || {})) { e.log.push({ at: ago(s.sentHours + .1), text: `${name(f)} changed from ${show(f, e.values[f])} to ${show(f, v)}` }); e.values[f] = v; }
      if (s.askedHours) { e.asked = ago(s.askedHours); e.log.push({ at: e.asked, text: 'Investor asked for the missing details' }); }
      if (s.sentHours) { e.decision = 'sent'; e.log.push({ at: ago(s.sentHours), text: 'Sent to trading' }); }
      return e;
    });
    return { emails, open: 1, step: 'all', view: 'list', asking: false, draft: { from: '', text: '' } };
  }
  const name = id => R.FIELDS.find(f => f.id === id).name;

  /* ---------- memory: this browser only, and the page still works without it ---------- */
  let state = fresh(), reading = false;
  try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && Array.isArray(old.emails)) state = { ...state, ...old }; } catch { /* start from the sample */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* nothing to do */ } };
  const current = () => state.emails.find(e => e.id === state.open) || state.emails[0];
  const log = (e, text) => e.log.push({ at: Date.now(), text });

  const waited = e => { const h = R.hoursWaiting(e, Date.now()); return h < 1 ? 'under 1 hour' : h < 24 ? `${Math.floor(h)} ${h < 2 ? 'hour' : 'hours'}` : `${Math.floor(h / 24)} ${h < 48 ? 'day' : 'days'}`; };
  const when = t => new Date(t).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  /* ---------- drawing ---------- */
  function draw() {
    save();
    const at = document.activeElement && document.activeElement.id, late = state.emails.filter(e => R.isLate(e, Date.now())).length, open = state.emails.filter(R.isOpen).length;
    $('headline').textContent = late ? `${late} ${late === 1 ? 'email has' : 'emails have'} waited more than a day` : open ? `${open} open ${open === 1 ? 'email' : 'emails'}, none late` : 'The inbox is clear';
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.dataset.view === state.view);
    $('list').hidden = state.view !== 'list'; $('paste').hidden = state.view !== 'paste';
    const s = R.keptAsRead(state.emails);
    $('score').textContent = s.orders ? `In ${s.orders} sent ${s.orders === 1 ? 'order' : 'orders'}, ${s.kept} of ${s.fields} fields went out as the AI read them. A person changed the rest.` : '';
    drawSteps(); drawRows(); drawDetail(); drawPaste();
    if (at && $(at) && document.activeElement !== $(at)) $(at).focus({ preventScroll: true });
  }

  function drawSteps() {
    const count = s => state.emails.filter(e => R.stepOf(e) === s).length;
    $('steps').innerHTML = [['all', 'All', state.emails.length], ...Object.entries(R.STEPS).map(([id, n]) => [id, n, count(id)])]
      .map(([id, n, c]) => `<button id="step-${id}" data-step="${id}" aria-pressed="${state.step === id}">${n} ${c}</button>`).join('');
  }

  /* Open emails first, the longest wait on top. */
  function drawRows() {
    const now = Date.now(), rank = e => R.isOpen(e) ? -R.hoursWaiting(e, now) : 1e9 - e.at / 1e6;
    const list = state.emails.filter(e => state.step === 'all' || R.stepOf(e) === state.step).sort((a, b) => rank(a) - rank(b));
    $('rows').innerHTML = list.map(e => {
      const n = e.isOrder ? R.problems(e, companies).length : 0, step = R.stepOf(e);
      const status = step !== 'check' ? R.STEPS[step] : !e.isOrder ? 'Probably not an order' : n ? `${n} ${n === 1 ? 'field needs' : 'fields need'} a person` : 'Ready to send';
      return `<button class="row" id="row-${e.id}" data-id="${e.id}" aria-pressed="${e.id === current().id}"><b>${esc(e.from)}</b><small class="${R.isLate(e, now) ? 'late' : ''}">${R.isOpen(e) ? waited(e) : ''}</small><small>${status}</small></button>`;
    }).join('') || '<p>No emails in this step.</p>';
  }

  /* The email with the AI's evidence marked. Words used by two fields are split so both can light up. */
  function marked(e) {
    if (!e.isOrder) return esc(e.text);
    const spans = R.FIELDS.flatMap(({ id }) => {
      const q = e.reading.fields[id].quote; if (!q) return [];
      const m = e.text.match(new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'i'));
      return m ? [{ id, from: m.index, to: m.index + m[0].length }] : [];
    });
    const cuts = [...new Set([0, e.text.length, ...spans.flatMap(s => [s.from, s.to])])].sort((a, b) => a - b);
    return cuts.slice(1).map((to, i) => {
      const from = cuts[i], part = esc(e.text.slice(from, to)), ids = spans.filter(s => s.from <= from && s.to >= to).map(s => s.id);
      if (!ids.length) return part;
      const doubt = ids.some(id => (R.problemOf(e, id, companies) || {}).type);
      return `<mark class="${doubt ? 'doubt' : ''}" data-ids="${ids.join(' ')}">${part}</mark>`;
    }).join('');
  }

  function fieldRow(e, { id, name: label }) {
    const v = e.values[id], p = R.problemOf(e, id, companies), off = e.decision ? ' disabled' : '', changed = R.changedByPerson(e, id), read = R.readValue(e, id);
    const pick = list => `<select id="f-${id}" data-f="${id}"${off}><option value="">Choose</option>${list.map(([val, text]) => `<option value="${esc(val)}"${val === v ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
    const input = id === 'side' ? pick([['buy', 'Buy'], ['sell', 'Sell']])
      : id === 'company' ? pick([...companies.map(c => [c, c]), ...(v && !companies.includes(v) ? [[v, `${v} (not listed)`]] : [])])
      : `<input id="f-${id}" data-f="${id}" inputmode="decimal" autocomplete="off" value="${v === null ? '' : esc(show(id, v))}"${off}>`;
    const line = p ? `<p class="bad">${esc(p.text)}</p>${p.type === 'check' && !off ? `<button id="ok-${id}" data-ok="${id}">It’s right</button>` : ''}`
      : changed ? `<p>Set by a person. ${read === null ? 'The email didn’t say.' : `The AI read ${esc(show(id, read))}.`}</p>`
      : `<p>${e.confirmed[id] ? 'Confirmed by a person. ' : ''}From “${esc(e.reading.fields[id].quote)}”</p>`;
    return `<div class="field${p ? ' open' : ''}" data-row="${id}"><label for="f-${id}">${label}</label>${input}${line}</div>`;
  }

  function drawDetail() {
    const e = current(), twin = R.twinOf(e, state.emails), stop = R.sendProblem(e, companies), ask = e.isOrder ? R.askFor(e, sender) : '', { shares, price } = e.values;
    const side = e.isOrder
      ? R.FIELDS.map(f => fieldRow(e, f)).join('') + `<div class="total"><span>Order value</span><span>${shares && price ? money(shares * price) : 'Not known yet'}</span></div>`
      : `<h3>${e.decision ? 'This is not an order' : 'This may not be an order'}</h3><p>${esc(e.reading.note)}</p>`;
    const acts = e.decision ? `<button id="reopen" data-act="reopen">Reopen</button>`
      : e.isOrder ? `<button class="main" id="send" data-act="send"${stop ? ' disabled' : ''}>Send to trading</button>${stop ? `<p>${stop}</p>` : ''}${ask ? `<button id="askb" data-act="ask">Ask for what’s missing</button>` : ''}<button id="close" data-act="close">Not an order</button>`
      : `<button class="main" id="close" data-act="close">Close it</button><button id="isorder" data-act="order">It is an order</button>`;
    $('detail').innerHTML = `<h2>${esc(e.subject)}</h2><p><b>${esc(e.from)}</b>${e.firm ? `, ${esc(e.firm)}` : ''}. ${R.STEPS[R.stepOf(e)]}${R.isOpen(e) ? `, open for ${waited(e)}` : ''}.</p>
      ${twin ? `<div class="note"><b>Same person, same shares.</b> Another open email from ${esc(twin.from)} looks like the same order. Send only one.<br><button id="twin" data-id="${twin.id}">See the other email</button> <button id="dup" data-act="dup">Close this one as a duplicate</button></div>` : ''}
      <div class="mail"><div><div class="text">${marked(e)}</div>
        ${state.asking && ask && !e.decision ? `<div id="ask"><label for="reply"><b>Reply to ${esc(e.from)}</b></label><textarea id="reply" rows="11">${esc(ask)}</textarea><div><button id="copy" data-act="copy">Copy the reply</button><button class="main" id="asked" data-act="asked">I sent it, mark as waiting</button></div><p id="said" role="status"></p></div>` : ''}
        <div class="log"><h3>History</h3><ol>${e.log.slice().reverse().map(l => `<li>${esc(l.text)}<small>${when(l.at)}</small></li>`).join('')}</ol></div></div>
      <div>${side}<div class="acts">${acts}</div></div></div>`;
  }

  function drawPaste() {
    $('how').textContent = hasClaude() ? 'Claude reads the email and fills in the order. The same checks apply to what it returns.' : 'This public demo has no AI key, so a simple pattern reader fills in the order. The sample emails were read by Claude in advance.';
    for (const k of ['from', 'text']) if ($(`p-${k}`).value !== state.draft[k]) $(`p-${k}`).value = state.draft[k];
    $('p-go').disabled = reading; $('p-go').textContent = reading ? 'Reading…' : 'Read this email';
  }

  /* ---------- what a person can do ---------- */
  const acts = {
    send(e) { if (R.sendProblem(e, companies)) return; e.decision = 'sent'; log(e, 'Sent to trading'); },
    close(e) { e.decision = 'closed'; log(e, 'Closed as not an order'); },
    dup(e) { e.decision = 'closed'; log(e, 'Closed as a duplicate'); },
    order(e) { e.isOrder = true; log(e, 'Marked as an order'); },
    reopen(e) { log(e, 'Reopened'); e.decision = null; },
    ask() { state.asking = !state.asking; },
    asked(e) { e.asked = Date.now(); state.asking = false; log(e, 'Investor asked for the missing details'); }
  };

  document.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const e = current();
    if (b.dataset.view) state.view = b.dataset.view;
    else if (b.dataset.step) state.step = b.dataset.step;
    else if (b.dataset.id) { state.open = +b.dataset.id; state.asking = false; draw(); if (innerWidth <= 760 || b.id === 'twin') $('detail').scrollIntoView({ block: 'start' }); return; }
    else if (b.dataset.ok) { e.confirmed[b.dataset.ok] = true; log(e, `${name(b.dataset.ok)} confirmed as ${show(b.dataset.ok, e.values[b.dataset.ok])}`); }
    else if (b.dataset.act === 'copy') { let ok = true; try { await navigator.clipboard.writeText($('reply').value); } catch { ok = false; $('reply').select(); } $('said').textContent = ok ? 'Copied.' : 'Select the text and copy it.'; return; }
    else if (b.dataset.act) acts[b.dataset.act](e);
    else if (b.id === 'reset') state = fresh();
    else return;
    draw();
  });

  document.addEventListener('change', ev => {
    const id = ev.target.dataset.f; if (!id) return;
    const e = current(), before = e.values[id], raw = ev.target.value;
    const v = id === 'shares' || id === 'price' ? R.numbersIn(raw)[0] ?? null : raw || null;
    if (v !== before) { e.values[id] = v; delete e.confirmed[id]; log(e, `${name(id)} changed from ${show(id, before)} to ${show(id, v)}`); }
    draw();
  });

  /* Pointing at a field lights up its words in the email. */
  for (const type of ['focusin', 'pointerover']) document.addEventListener(type, ev => {
    const row = ev.target.closest && ev.target.closest('[data-row]');
    for (const m of document.querySelectorAll('mark')) m.classList.toggle('lit', !!row && m.dataset.ids.split(' ').includes(row.dataset.row));
  });

  $('paste').addEventListener('input', () => { state.draft = { from: $('p-from').value, text: $('p-text').value }; save(); });
  $('paste').addEventListener('submit', async ev => {
    ev.preventDefault();
    const from = $('p-from').value.trim(), text = $('p-text').value.trim();
    $('p-error').textContent = !from ? 'Add who sent it.' : text.length < 10 ? 'Paste the email text.' : '';
    if ($('p-error').textContent || reading) return;
    reading = true; drawPaste();
    const got = await READER.read(text, companies);
    reading = false;
    const e = make({ id: Math.max(...state.emails.map(x => x.id)) + 1, from, firm: '', subject: text.split('\n').find(l => l.trim().length > 12)?.trim().slice(0, 60) || 'New email', text, reading: got.reading, at: Date.now(), by: got.by });
    if (got.failed) log(e, 'Claude could not read this one, so simple patterns were used');
    state.emails.push(e); Object.assign(state, { open: e.id, view: 'list', step: 'all', asking: false, draft: { from: '', text: '' } });
    draw(); $('detail').scrollIntoView({ block: 'start' });
  });

  setInterval(() => { if (!document.activeElement || !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) draw(); }, 6e4);
  draw();
}
