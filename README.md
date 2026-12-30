# Order intake desk

A small tool that turns messy emails into clean orders. AI reads each email, code checks the AI's work against the email's own words, and a person decides what goes to trading.

**Live demo:** use the website link in the About box on this page.

![An email with the AI's evidence marked, beside the order it became](screenshot.png)

All people, funds, companies and emails are made up.

## The problem

A desk that matches buyers and sellers of private company shares gets its orders by email. One person writes "12k at up to 18.50", another writes "time to part with my stock". Someone retypes each one by hand. That is slow, and one extra zero turns a $210,000 order into a $2.1 million one.

## How it works

1. **Read.** AI fills in four fields: side, company, shares and price. For each one it must copy the exact words that prove it.
2. **Check.** Code compares every value with those words. If the email says 5,000 and the AI says 50,000, the field turns red.
3. **Decide.** A person fixes or confirms the red fields, then sends the order.
4. **Ask.** If something is missing, the page writes a reply that asks only for that.
5. **Track.** The inbox puts the longest wait on top and marks anything older than a day.

## Rules it follows

- The AI never guesses. What is not in the email stays empty
- Nothing goes to trading while a field is missing or in doubt
- A company outside the approved list stays blocked, even if someone confirms it
- Two open emails from the same person about the same shares are linked, so an order isn't sent twice
- Every change is kept in the email's history, with the old and the new value
- The email is treated as data. Instructions written inside it can't skip the checks

## Try it

1. Open Dana Whitlock's first email. The AI read 50,000 shares. Correct it and send it.
2. Open Priya Raman's email and click **Ask for what's missing**.
3. Open Rita Falk's email. Her company isn't on the list, so **Send to trading** stays off.
4. Click **Paste an email** and write your own.

## About the AI in this demo

A public page can't hold an AI key, because anyone could copy it. So:

- The sample emails were read in advance with Claude. Two mistakes were planted on purpose: one the checks catch, and one that a person had to catch
- Emails you paste here are read by a simple pattern reader, and the history says so
- When the same page runs as a Claude artifact, it calls Claude live. The prompt is in `reader.js`

Both readers return the same shape and go through the same checks.

## Files

| File | What it holds |
|---|---|
| `rules.js` | The checks, the steps, the reply and the duplicate search |
| `reader.js` | The AI prompt and the simple reader |
| `sample.js` | The made-up emails and the company list |
| `app.js` | What the page shows and how it responds |
| `index.html`, `style.css` | Layout and look |
| `rules.test.js` | Tests for the rules. Run them with `node --test` (Node 18 or later) |

## Limits

- The checks prove that a number is in the email, not that it is the right one. Ivo Santos wrote two sizes in one email, and a person had to pick
- There is no sign-in, and data stays in one browser. A real version needs a shared database and a history nobody can edit
- It doesn't connect to a mailbox, send email or place orders
- A real version would call the AI from a small server that keeps the key private

## How it was built

Planned and built together with AI (Claude), including the code and the tests.
