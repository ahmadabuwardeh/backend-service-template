# Optional Pattern: Money as Integer Minor Units

> **Status: OPTIONAL.** This template bakes in no money handling — most products
> never touch it, and the ones that do should adopt a convention deliberately. If
> your product carries monetary amounts, this is the convention the production
> service this template was extracted from settled on, preserved so the sharp edges
> are not rediscovered. On adoption: record the decision in
> `docs/agent-decisions.md`, add the rule to your `CLAUDE.md` code-style list, and
> treat it as a standing rule during `bc-refinement`.

## The convention

Store monetary amounts as **integer minor units**, always accompanied by the currency
and the conversion factor:

- Columns: `*_minor` (e.g. `total_amount_minor`) as `bigint`, plus `currency` (major
  ISO code, e.g. `USD`) and the minor-to-major unit factor.
- Never `FLOAT` or `DOUBLE`; never store pre-converted major-unit decimals as the
  source of truth.
- In TypeScript, keep amounts as integers; convert to major units for **presentation
  only**, never for arithmetic.

## The Money value object

Make the rules enforceable in code rather than by convention: a `MoneyAmount` VO
holding `(amountMinor, currency, factor)` whose

- constructor rejects non-integer amounts and non-positive factors,
- `add()` **throws on a currency mismatch** — there is no implicit conversion,
  anywhere, ever,
- `equals()` compares currency first, and includes the factor (two amounts agreeing
  on minor units but disagreeing on the factor describe different sums of money),
- `toMajorUnits()` exists for display and is never used for arithmetic.

Aggregates and reports are then arrays of `MoneyAmount` — **one entry per currency,
and an empty array (not a zero) when there was no activity**, because a bare zero
forces the caller to invent a currency.

## Sharp edges (each of these caused a real defect or near-miss at the source)

- **Fix the factor's direction and never mix the two.** A minor-to-major factor can
  be a divisor (`major = minor / 100`) or the reciprocal multiplier (`0.01`). Both
  are defensible; a codebase that holds both without an explicit boundary conversion
  has a silent 10,000× error waiting. Pick one per contract and document it on every
  wire shape.
- **Sum what was charged, not face value.** If line items carry both a unit price and
  a charged line total (fees, discounts, taxes), aggregates must read the charged
  total — summing `unit × qty` produces figures that are internally consistent and
  jointly wrong next to the real total.
- **Never sum or compare across currencies.** With no FX source there is no combined
  figure; absence is the honest answer. If a single-currency headline is ever
  required, convert at query/read time with a dated FX source — never at write time,
  which bakes a rate policy into immutable history.
- **FX conversion, if it happens, happens once, at a recorded rate.** Store the rate,
  its timestamp and provider on the converted record, so a figure can always be
  explained.
