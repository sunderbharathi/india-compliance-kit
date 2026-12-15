# AGENTS.md

Instructions for AI agents using or changing [india-compliance-kit](https://github.com/sunderbharathi/india-compliance-kit). People: start with README.md.

Affiliate disclosure, tracker and identifier checks for Indian publishers.

## Commands

```
node --test
```
```
node bin/ick.js disclosure <page.html>
```
```
node bin/ick.js pii <file>
```
```
node bin/ick.js reconcile <clicks.csv> <orders.csv>
```
```
node bin/ick.js   # lists all commands
```

## Rules

- Not legal advice. A clean run does not mean compliant; say so when reporting.
- rules/in.json marks what is unverified. Do not state those as fact.
- Keep identifier output masked.
- No dependencies. Add a test for any change and run the tests before saying it is done.
- Never commit secrets, real user exports, logs or personal data.
