# The Draw

A gift exchange where you draw a name and get a few good clues. Each participant answers a short,
abstract questionnaire, so whoever draws them can find something they'll actually keep.

**Status:** early. The matching core is specified (`SPEC.md`) and pinned by a frozen acceptance suite;
the implementation is not written yet.

## Develop

```bash
npm ci
npm run verify
```

`npm run test:acceptance` runs the frozen suite, which fails until the core is implemented.
