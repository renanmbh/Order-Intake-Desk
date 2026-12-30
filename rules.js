/* The rules of the process, with no page code.
   Works in a browser (window.RULES) and in Node (require('./rules.js')).
   The AI only suggests. Everything in this file is plain code that checks it. */
(function () {
  'use strict';

  const FIELDS = [
    { id: 'side', name: 'Side' },
    { id: 'company', name: 'Company' },
    { id: 'shares', name: 'Shares' },
    { id: 'price', name: 'Price per share' }
  ];
  const STEPS = { check: 'To check', waiting: 'Waiting for investor', sent: 'Sent to trading', closed: 'Closed' };
  const SIDE_WORDS = { buy: /\b(buy|buying|purchase|acquire|bid)\b/i, sell: /\b(sell|selling|sale)\b/i };
  const LATE_HOURS = 24;

  /* Spaces, line breaks and capitals don't count when comparing text. */
  const flat = text => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();

  /* Every number in a piece of text: "5,000", "12k", "$1.2 million". */
  function numbersIn(text) {
    const size = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6 };
    return [...String(text || '').matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k|m|thousand|million)?\b/gi)]
      .map(m => Math.round(parseFloat(m[1].replace(/,/g, '')) * (size[(m[2] || '').toLowerCase()] || 1) * 100) / 100);
  }

  const isEmpty = value => value === null || value === undefined || value === '';
  const readValue = (email, field) => (email.reading.fields[field] || {}).value ?? null;
  const changedByPerson = (email, field) => email.values[field] !== readValue(email, field);

  /* Does the email really say what the AI says it says? Returns the reason to look again, or ''. */
  function doubt(email, field) {
    const { value, quote } = email.reading.fields[field] || {};
    if (!quote || !flat(email.text).includes(flat(quote))) return 'These words are not in the email';
    if (field === 'shares' || field === 'price') {
      const found = numbersIn(quote);
      if (!found.includes(value)) return `Read as ${value.toLocaleString('en-CA')}, but the email says ${found.length ? found.map(n => n.toLocaleString('en-CA')).join(' or ') : 'no number here'}`;
    }
    if (field === 'side' && !SIDE_WORDS[value].test(quote)) return `The email never says “${value}” directly`;
    if (field === 'company' && !flat(quote).includes(flat(value).split(' ')[0])) return 'The email uses a different name';
    return '';
  }

  /* What is stopping this field: nothing (null), missing, blocked, or something to check. */
  function problemOf(email, field, companies) {
    const value = email.values[field];
    if (isEmpty(value)) return { type: 'missing', text: 'Not in the email' };
    if (field === 'company' && !companies.includes(value)) return { type: 'blocked', text: `${value} is not on our company list` };
    if ((field === 'shares' || field === 'price') && !(value > 0)) return { type: 'missing', text: 'Must be more than zero' };
    if (changedByPerson(email, field) || email.confirmed[field]) return null;
    const why = doubt(email, field);
    return why ? { type: 'check', text: why } : null;
  }
  const problems = (email, companies) => FIELDS.map(f => ({ field: f.id, ...problemOf(email, f.id, companies) })).filter(p => p.type);

  /* Nothing goes to trading with an open problem. Returns the reason, or '' when it can go. */
  function sendProblem(email, companies) {
    if (!email.isOrder) return 'This email is not marked as an order.';
    const open = problems(email, companies);
    if (!open.length) return '';
    return `${open.length} ${open.length === 1 ? 'field needs' : 'fields need'} a person first.`;
  }

  /* The step is worked out, not typed in. */
  const stepOf = email => email.decision || (email.asked ? 'waiting' : 'check');
  const isOpen = email => !email.decision;

  /* An email is late when nothing has happened to it for a day. */
  const hoursWaiting = (email, now) => Math.max(0, (now - (email.asked || email.at)) / 36e5);
  const isLate = (email, now) => isOpen(email) && hoursWaiting(email, now) >= LATE_HOURS;

  /* Same person, same company, same side, both still open. */
  const twinOf = (email, all) => !isOpen(email) || !email.isOrder ? null : all.find(o => o !== email && isOpen(o) && o.isOrder
    && flat(o.from) === flat(email.from) && !isEmpty(o.values.company) && o.values.company === email.values.company && o.values.side === email.values.side) || null;

  /* A reply that asks only for what is missing. */
  function askFor(email, sender) {
    const need = FIELDS.filter(f => isEmpty(email.values[f.id])).map(f => ({
      side: 'whether you want to buy or sell',
      company: 'which company the shares are in',
      shares: 'how many shares',
      price: email.values.side === 'buy' ? 'the highest price per share you would pay' : email.values.side === 'sell' ? 'the lowest price per share you would accept' : 'your price per share'
    })[f.id]);
    if (!need.length) return '';
    return `Hi ${email.from.split(' ')[0]},\n\nThank you for your email. Before we can go ahead, could you please confirm:\n\n${need.map(n => `- ${n}`).join('\n')}\n\nNothing will move until we hear from you.\n\n${sender}`;
  }

  /* How often the AI was right: fields that reached trading exactly as it read them. */
  function keptAsRead(all) {
    const sent = all.filter(e => e.decision === 'sent');
    return { orders: sent.length, fields: sent.length * FIELDS.length, kept: sent.reduce((n, e) => n + FIELDS.filter(f => !changedByPerson(e, f.id)).length, 0) };
  }

  /* Turn any reading into a known shape. Whatever does not fit becomes empty. */
  function tidy(raw) {
    const fields = {}, given = (raw && raw.fields) || {};
    for (const { id } of FIELDS) {
      let { value = null, quote = '' } = given[id] || {};
      if (id === 'side') value = ['buy', 'sell'].includes(value) ? value : null;
      else if (id === 'company') value = typeof value === 'string' && value.trim() ? value.trim() : null;
      else value = typeof value === 'number' && isFinite(value) && value > 0 ? value : null;
      fields[id] = { value, quote: value === null ? '' : String(quote || '') };
    }
    return { isOrder: !!(raw && raw.isOrder), note: String((raw && raw.note) || '').slice(0, 200), fields };
  }

  const api = { FIELDS, STEPS, LATE_HOURS, numbersIn, readValue, changedByPerson, doubt, problemOf, problems, sendProblem, stepOf, isOpen, hoursWaiting, isLate, twinOf, askFor, keptAsRead, tidy };
  if (typeof module === 'object' && module.exports) module.exports = api; else window.RULES = api;
})();
