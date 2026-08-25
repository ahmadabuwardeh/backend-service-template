# Optional Pattern: Schema-per-Tenant Multi-Tenancy

> **Status: OPTIONAL.** This template is single-tenant by default. Schema-per-tenant
> is an architectural choice, not part of the DDD → BDD → TDD methodology — adopt it
> only if the product is genuinely multi-tenant with hard isolation requirements, and
> record the adoption in `docs/agent-decisions.md`. This write-up preserves the design
> from the production service this template was extracted from, so a project that
> needs it does not rediscover the sharp edges.

## The model

One PostgreSQL database; each tenant gets their own schema containing a complete set
of the tenant-scoped tables:

```
PostgreSQL Database: <service>
│
├── public schema              ← shared/global data
├── tenant_<id_a>              ← Tenant A: their own complete set of tables
├── tenant_<id_b>              ← Tenant B: isolated, no overlap with A
└── ...
```

Schema name format: `tenant_<tenantId with hyphens replaced by underscores>`.

**A tenant's existence = their schema existing.** Background jobs enumerate tenants by
querying `information_schema.schemata WHERE schema_name LIKE 'tenant_%'`. A
`public.tenants` lookup table (id, key, schema_name, name, status) is useful as a
metadata registry, but schema existence stays authoritative — two sources of truth for
"which tenants exist" will eventually disagree.

## Per-request tenant routing

Every HTTP request carries a tenant context:

1. A CLS (continuation-local storage) namespace is initialised **before the ORM is
   configured** — import order matters, so the hook below can see the namespace.
2. Auth middleware resolves the tenant from the request and stores the tenant schema
   in the CLS context (`TenantContextService.setTenantSchema(tenantId)`).
3. The ORM gets a `beforeQuery` hook that reads the namespace and sets `search_path`
   on every query.
4. All model queries automatically hit the correct tenant schema — **no `tenant_id`
   column needed anywhere** in tenant-scoped tables.

## Provisioning

Tenant onboarding is an explicit, API-key-protected endpoint (e.g.
`POST /v1/setup/provision`):

1. `CREATE SCHEMA tenant_xyz`, then run all tenant-scoped migrations inside it.
2. Seed default configuration into the new schema.
3. Tenant is live.

Keep two migration sets from day one — `public-migrations/` and tenant-scoped
`migrations/` — and a runner that applies the tenant set to *every* tenant schema.
Retrofitting the split later is painful.

## Rules that follow (from the source project's standing rules)

- **Global / shared tables** → `public` schema. **Per-tenant tables** → the tenant
  schema, selected via CLS context.
- Repositories targeting tenant tables must resolve the schema on **every** query
  (e.g. `Model.schema(tenantContextService.getTenantSchema())`) — never cache a model
  bound to a schema across requests.
- **Cross-schema FKs from tenant tables to `public` tables are logical only** — no
  Postgres FK constraint can span them. Integrity is maintained by (a) public tables
  being append-only / soft-delete only, and (b) cascade rules enforced in application
  code.
- Anything that escapes the request context — queues, cron jobs, event publishing —
  must carry the tenant id **explicitly** in its payload. Deriving a tenant by
  reversing a schema name is exact only until the naming helper changes, and its
  failure mode is silent misattribution.
- A BC that persists nothing in Postgres (e.g. one backed by an external warehouse)
  has no `search_path` protection — there, a bound `tenant_id` predicate on every
  query **is** the tenant boundary, and it is a security boundary, not a convenience
  field.

## Costs to accept before choosing this

- Migrations run once per schema: slower deploys, and a failure can leave schemas at
  mixed versions — the runner must be idempotent and resumable.
- Cross-tenant analytics cannot join one table; they need per-schema fan-out or an
  external warehouse.
- Connection poolers that pin `search_path`, ORM schema caching, and any raw SQL are
  all places where tenant isolation can silently break; test them explicitly.
- Every background entry point (jobs, consumers, webhooks) needs its own tenant
  resolution — the HTTP middleware protects only HTTP.

## The alternative

A `tenant_id` column on every tenant-scoped table (optionally with Postgres row-level
security) is operationally simpler and usually sufficient when isolation requirements
are soft. The methodology is agnostic; pick per project and write the decision down.
