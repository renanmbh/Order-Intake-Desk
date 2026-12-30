/* Made-up emails. Every person, fund and company here is invented.
   The readings were prepared in advance with Claude. Emails 1 and 10 have a mistake planted on purpose:
   the checks catch the first one, and a person had to catch the second. */
(function () {
  'use strict';
  const companies = ['Brackwell Energy', 'Lumenweft', 'Norvane Robotics', 'Quillfin', 'Tessolo Health'];
  const f = (value, quote) => ({ value, quote: quote || '' });
  const order = (note, side, company, shares, price) => ({ isOrder: true, note, fields: { side, company, shares, price } });

  const emails = [
    { id: 1, hours: 30, from: 'Dana Whitlock', firm: 'Former employee', subject: 'my norvane shares',
      text: `hi there,\n\nI left Norvane last spring and I'd like to sell 5,000 of my shares. Not in a huge rush but would be good to have it done before my move in March.\n\nI was thinking $42 a share, a friend got around that.\n\nthanks\nDana`,
      reading: order('Wants to sell Norvane Robotics shares from a past job.', f('sell', 'sell'), f('Norvane Robotics', 'Norvane'), f(50000, 'sell 5,000 of my shares'), f(42, '$42 a share')) },
    { id: 2, hours: 3, from: 'Marcus Oyelaran', firm: 'Tidewell Partners', subject: 'Quillfin, buy interest',
      text: `Morning,\n\nWe are looking to buy about 12k shares of Quillfin. We can go up to $18.50 each. Happy to take it in two blocks if that is easier.\n\nMarcus`,
      reading: order('Wants to buy Quillfin, in one or two blocks.', f('buy', 'looking to buy'), f('Quillfin', 'Quillfin'), f(12000, '12k shares'), f(18.5, 'up to $18.50 each')) },
    { id: 3, hours: 52, from: 'Priya Raman', firm: 'Early investor', subject: 'Tessolo, what are my options?',
      text: `Hello,\n\nI invested in Tessolo Health early on and I'm thinking of selling some of it this quarter. I don't really know what a fair price looks like right now.\n\nWhat do you need from me to get started?\n\nPriya`,
      reading: order('Wants to sell part of a Tessolo Health holding, but gives no numbers.', f('sell', 'thinking of selling some of it'), f('Tessolo Health', 'Tessolo Health'), f(null), f(null)) },
    { id: 4, hours: 6, from: 'Tom Becker', firm: 'Former employee', subject: 'time to let go',
      text: `Hey,\n\nBeen going back and forth on this for a year, but I think it's time to part with my Brackwell stock. It's 2,400 shares in total and I wouldn't go under $61.\n\nCall me if easier.\nTom`,
      reading: order('Wants to sell all of his Brackwell Energy shares.', f('sell', 'time to part with my Brackwell stock'), f('Brackwell Energy', 'Brackwell'), f(2400, '2,400 shares in total'), f(61, "wouldn't go under $61")) },
    { id: 5, hours: 8, from: 'Helen Cho', firm: 'Investor', subject: 'Tax form for last year',
      text: `Hi,\n\nCould you tell me when the tax documents for my 2025 sale will be ready? My accountant is asking.\n\nThank you,\nHelen`,
      reading: { isOrder: false, note: 'Asks when tax documents for a past sale will be ready.', fields: {} } },
    { id: 6, hours: 2, from: 'Dana Whitlock', firm: 'Former employee', subject: 'Re: my norvane shares',
      text: `hi again, just checking someone saw this? still want to sell the 5,000 shares of Norvane at $42.\n\nDana`,
      reading: order('Follows up on an earlier email about the same shares.', f('sell', 'want to sell'), f('Norvane Robotics', 'Norvane'), f(5000, '5,000 shares'), f(42, '$42')) },
    { id: 7, hours: 5, from: 'Rita Falk', firm: 'Coldwater Capital', subject: 'Zephyrine Bio',
      text: `Do you have anyone selling Zephyrine Bio? We'd like to buy 1,500 shares, max $12 per share.\n\nRita Falk\nColdwater Capital`,
      reading: order('Wants to buy Zephyrine Bio shares.', f('buy', "We'd like to buy"), f('Zephyrine Bio', 'Zephyrine Bio'), f(1500, '1,500 shares'), f(12, 'max $12 per share')) },
    { id: 8, hours: 70, askedHours: 46, from: 'Omar Haddad', firm: 'Sable Row Fund', subject: 'Interest in Lumenweft',
      text: `Hi team,\n\nWe'd like to purchase 20,000 shares of Lumenweft before year end. Please tell me what is available.\n\nOmar`,
      reading: order('Wants to buy Lumenweft and gives no price.', f('buy', "We'd like to purchase"), f('Lumenweft', 'Lumenweft'), f(20000, '20,000 shares'), f(null)) },
    { id: 9, hours: 28, sentHours: 25, from: 'Grace Lindqvist', firm: 'Former employee', subject: 'Selling Quillfin shares',
      text: `Hello, I would like to sell 8,000 Quillfin shares at $19.25 per share.\n\nBest,\nGrace`,
      reading: order('Wants to sell Quillfin shares.', f('sell', 'sell 8,000 Quillfin shares'), f('Quillfin', 'Quillfin'), f(8000, '8,000 Quillfin shares'), f(19.25, '$19.25 per share')) },
    { id: 10, hours: 33, sentHours: 29, fix: { shares: 3000 }, from: 'Ivo Santos', firm: 'Marlpit Ventures', subject: 'Lumenweft order',
      text: `Hi,\n\nPlease buy Lumenweft for us. We said 2,500 on the phone but let's make it 3,000 shares. Limit is $27.\n\nIvo`,
      reading: order('Wants to buy Lumenweft and changed the size.', f('buy', 'Please buy'), f('Lumenweft', 'Lumenweft'), f(2500, 'We said 2,500 on the phone'), f(27, 'Limit is $27')) }
  ];

  const api = { companies, emails, sender: 'Order desk' };
  if (typeof module === 'object' && module.exports) module.exports = api; else window.SAMPLE = api;
})();
