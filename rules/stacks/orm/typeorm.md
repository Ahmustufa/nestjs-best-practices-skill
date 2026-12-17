---
title: TypeORM
scope: stack
category: orm
detect: [typeorm, "@nestjs/typeorm"]
---

# TypeORM

`synchronize: true` against a real database can silently drop columns and data. Multi-step writes outside a transaction leave partial state behind when one step fails.

## Rules

- **MUST** `typeorm/no-synchronize` — `synchronize: false` everywhere except throwaway local databases. Schema changes go through migrations.
- **MUST** `typeorm/transactions` — Multi-step writes run inside `dataSource.transaction()`, and every query in the callback uses the transactional `manager`, either directly or through `manager.getRepository(Entity)`. A repository injected with `@InjectRepository` runs **outside** the transaction.
- **SHOULD** `typeorm/for-root-async` — Configure with `TypeOrmModule.forRootAsync()` and inject `ConfigService`. Never hardcode credentials.
- **SHOULD** `typeorm/auto-load-entities` — Use `autoLoadEntities: true` and register entities per feature with `TypeOrmModule.forFeature([...])`.
- **SHOULD** `typeorm/abstract-entity-name` — Name a shared base class `AbstractEntity` or similar, never `BaseEntity`. That name collides with TypeORM's Active Record `BaseEntity`.
- **SHOULD** `typeorm/no-eager-everywhere` — Avoid `eager: true` on relations. Load relations explicitly per query (`relations`, or `leftJoinAndSelect`) to avoid over-fetching and N+1 queries.
- **SHOULD** `typeorm/hide-secrets` — Put `select: false` on password and secret columns. Load them explicitly only where they're needed (for example in login).
- **SHOULD** `typeorm/map-db-errors` — Map unique violations (`QueryFailedError` with Postgres `code === '23505'`, MySQL `ER_DUP_ENTRY`) to `ConflictException`, in the service or an exception filter.
- **CONSIDER** `typeorm/transactional-decorator` — Use `typeorm-transactional` (`@Transactional()`) when transactions span several services and passing `manager` around becomes noisy.
- **CONSIDER** `typeorm/tenant-scope` — In multi-tenant apps, enforce `tenantId` with a tenant-aware repository wrapper rather than relying on each query to remember it.

## When to Deviate

- The project uses the Active Record pattern (entities extend TypeORM's `BaseEntity`) → follow it consistently, keep `typeorm/transactions`, and use the `manager` for transactional work.
- Prototyping against a disposable local database → `synchronize: true` is acceptable, but never in a config that can reach shared environments.

## Example

```typescript
// database/abstract.entity.ts
export abstract class AbstractEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// accounts/account.entity.ts
@Entity('accounts')
export class Account extends AbstractEntity {
  @Column('numeric', { precision: 14, scale: 2 }) balance: string;
}

// accounts/accounts.service.ts
@Injectable()
export class AccountsService {
  constructor(private readonly dataSource: DataSource) {}

  async transfer(fromId: string, toId: string, amount: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const accounts = manager.getRepository(Account); // transactional repository
      const from = await accounts.findOneByOrFail({ id: fromId });
      const to = await accounts.findOneByOrFail({ id: toId });
      // ...balance checks, then:
      await accounts.save([from, to]);
    });
  }
}
```

```typescript
// app.module.ts
TypeOrmModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    type: 'postgres',
    url: config.getOrThrow<string>('DATABASE_URL'),
    autoLoadEntities: true,
    synchronize: false,
  }),
}),
```

```bash
npx typeorm migration:generate src/database/migrations/AddAccounts -d src/database/data-source.ts
npx typeorm migration:run -d src/database/data-source.ts
```

**Testing:** provide `{ provide: getRepositoryToken(Account), useValue: mockRepo }`. For transactional code, prefer a real database (Docker or testcontainers), because mocking `DataSource.transaction` mostly tests the mock.

**Health:** `TypeOrmHealthIndicator.pingCheck('database')` from `@nestjs/terminus`.

## See Also

- `core/data-access.md`: migrations, transactions, N+1, pagination
- `core/multi-tenancy.md`: tenant scoping
- `core/health-checks.md`
