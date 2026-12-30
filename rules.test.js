/* Run with: node --test */
const test = require('node:test'), assert = require('node:assert'), R = require('./rules.js'), S = require('./sample.js'), READER = require('./reader.js');

/* A clean order that passes every check. Each test changes one thing. */
const make = (over = {}, fields = {}) => {
  const reading = R.tidy({ isOrder: true, fields: { side: { value: 'sell', quote: 'sell' }, company: { value: 'Quillfin', quote: 'Quillfin' }, shares: { value: 5000, quote: '5,000 shares' }, price: { value: 42, quote: '$42' }, ...fields } });
  return { id: 1, from: 'Ana Lima', text: 'I want to sell 5,000 shares of Quillfin at $42', at: 0, reading, isOrder: true, values: Object.fromEntries(R.FIELDS.map(f => [f.id, reading.fields[f.id].value])), confirmed: {}, asked: null, decision: null, ...over };
};
const typeOf = (email, field) => (R.problemOf(email, field, S.companies) || {}).type;

test('numbers are read the way people type them', () => {
  assert.deepEqual(R.numbersIn('12k shares at $18.50, or 1.2 million'), [12000, 18.5, 1200000]);
  assert.deepEqual(R.numbersIn('5,000 more shares'), [5000]);
});
test('a clean order can go to trading', () => assert.equal(R.sendProblem(make(), S.companies), ''));
test('a number that does not match the email is caught', () => {
  const e = make({}, { shares: { value: 50000, quote: '5,000 shares' } });
  assert.equal(typeOf(e, 'shares'), 'check');
  assert.match(R.sendProblem(e, S.companies), /1 field needs a person/);
});
test('words that are not in the email are caught', () => assert.equal(typeOf(make({}, { price: { value: 42, quote: 'at least $42' } }), 'price'), 'check'));
test('a person can confirm or correct a doubtful field', () => {
  const e = make({}, { shares: { value: 50000, quote: '5,000 shares' } });
  e.confirmed.shares = true; assert.equal(typeOf(e, 'shares'), undefined);
  e.confirmed = {}; e.values.shares = 5000; assert.equal(typeOf(e, 'shares'), undefined);
});
test('a company outside the list stays blocked, even when confirmed', () => {
  const e = make({ confirmed: { company: true } }); e.values.company = 'Zephyrine Bio';
  assert.equal(typeOf(e, 'company'), 'blocked');
});
test('the reply asks only for what is missing', () => {
  const e = make({}, { price: { value: null } }), reply = R.askFor(e, 'Order desk');
  assert.match(reply, /lowest price per share/); assert.doesNotMatch(reply, /how many shares/);
  assert.equal(R.askFor(make(), 'Order desk'), '');
});
test('an email is late after a day, and asking the investor restarts the clock', () => {
  const day = 24 * 36e5;
  assert.equal(R.isLate(make(), day), true);
  assert.equal(R.isLate(make({ asked: day }), day), false);
  assert.equal(R.isLate(make({ decision: 'sent' }), day * 9), false);
});
test('two open orders from the same person are linked', () => {
  const a = make(), b = make({ id: 2 }), done = make({ id: 3, decision: 'sent' });
  assert.equal(R.twinOf(a, [a, b]), b); assert.equal(R.twinOf(a, [a, done]), null);
});
test('the score counts fields the person did not have to change', () => {
  const a = make({ decision: 'sent' }), b = make({ decision: 'sent' }); b.values.shares = 1;
  assert.deepEqual(R.keptAsRead([a, b, make()]), { orders: 2, fields: 8, kept: 7 });
});
test('a broken AI answer becomes empty fields, never a crash', () => {
  for (const bad of [null, 'text', {}, { isOrder: true, fields: { side: { value: 'hold' }, shares: { value: 'many' }, price: { value: -3 } } }])
    assert.ok(R.FIELDS.every(f => R.tidy(bad).fields[f.id].value === null));
});
test('the simple reader handles a plain email and leaves gaps empty', () => {
  const r = READER.simpleRead('We want to buy 1,200 shares of Lumenweft at $27.50.', S.companies).fields;
  assert.deepEqual([r.side.value, r.company.value, r.shares.value, r.price.value], ['buy', 'Lumenweft', 1200, 27.5]);
  assert.equal(READER.simpleRead('I want to sell my Quillfin for $200k', S.companies).fields.price.value, null);
});
test('the sample shows what it promises', () => {
  const email = id => { const s = S.emails.find(e => e.id === id), reading = R.tidy(s.reading); return { ...make(), text: s.text, reading, values: Object.fromEntries(R.FIELDS.map(f => [f.id, reading.fields[f.id].value])) }; };
  assert.deepEqual(R.problems(email(1), S.companies).map(p => p.field), ['shares']);
  assert.deepEqual(R.problems(email(2), S.companies), []);
  assert.deepEqual(R.problems(email(3), S.companies).map(p => p.type), ['missing', 'missing']);
  assert.deepEqual(R.problems(email(4), S.companies).map(p => p.field), ['side']);
  assert.deepEqual(R.problems(email(6), S.companies), []);
  assert.deepEqual(R.problems(email(7), S.companies).map(p => p.type), ['blocked']);
  assert.deepEqual(R.problems(email(8), S.companies).map(p => p.field), ['price']);
});
