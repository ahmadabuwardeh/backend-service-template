# Testing a Bounded Context

The rules every test follows — Arrange-Act-Assert, scenario IDs at the start of test
titles, the per-BC coverage bar — are in `CLAUDE.md` § Unit Testing Standards. This
page is the checklist behind them: what a new bounded context needs specs for before
its PR merges. `/bc-bootstrap` builds them layer by layer, test-first, and
`src/example-context/` is the worked example.

## What each layer's specs cover

| Layer | What to cover |
| --- | --- |
| `application/services` | All public methods — happy path + every exception branch |
| `application/jobs` (if any) | Each `@Cron` method — verifies it calls the repository and completes without error |
| `infrastructure/repositories` | All public methods — mock the ORM model, assert correct calls and return values |
| `infrastructure/acl` (adapters) | All public methods — mock the downstream (HTTP, SDK, port), assert translation and the failure policy |
| `presentation/<surface>` controllers | All handler methods — mock the service, assert DTO mapping and pagination fields |
| `presentation/mappers` | Field mapping including null semantics |
| `domain/utils` | Pure functions — cover all branches (all known formats + unknown → null) |
| `domain/value-objects` | Every invariant (the throw) and every behaviour method |
| module file (adapter selection) | Which adapter binds under which switch value — read the factory off module metadata |
| `test/<bc>.e2e-spec.ts` (smoke) | Each endpoint once through the REAL pipeline (ValidationPipe, versioning, param pipes) with ports mocked — the layer unit specs cannot see. Run with `npm run test:e2e` |

## What needs no spec

- TypeScript interfaces (`domain/ports/**`) — no executable code
- ORM model class definitions (`infrastructure/models/**`) — no business logic
- Enum files — no executable code

None of them counts toward the coverage bar either (`collectCoverageFrom` in
`jest.config.ts`).

## What the template does not test: the database

No spec here touches a database: repository specs mock the ORM model, and the e2e
smoke mocks the ports. The template ships no migration runner
(`docs/new-bounded-context.md` § 2, step 6), so nothing builds a schema to test
against. A rule that only the database enforces — a unique index, a conditional
update, a foreign key — is tested nowhere, however green the suite.

Until the project adopts a runner, a BC's close report lists each such rule as
untested. Once it has one, each gets a test against a real database built by the
migrations, on the same engine as production.

## A test, in shape

```typescript
it('[ANN-07] publish should throw Conflict when the announcement is archived', async () => {
  // Arrange
  repository.findById.mockResolvedValue(record({ status: AnnouncementStatus.ARCHIVED }));

  // Act & Assert
  await expect(service.publish('ann-1')).rejects.toThrow(ConflictException);
});
```
