---
title: Mongoose (MongoDB)
scope: stack
category: orm
detect: [mongoose, "@nestjs/mongoose"]
---

# Mongoose (MongoDB)

Mongoose documents carry internals (`_id`, `__v`, hidden fields) that leak easily into responses. MongoDB transactions silently aren't available on standalone servers, and building indexes on startup can stall production.

## Rules

- **MUST** `mongoose/hide-secrets` — Mark password and secret fields `select: false`, and strip them (plus `__v`) in a `toJSON` transform or response mapper.
- **MUST** `mongoose/transactions-need-replica-set` — Multi-document transactions (`session.withTransaction`) require a replica set or sharded cluster. Run local, CI and test databases as single-node replica sets when code uses transactions.
- **SHOULD** `mongoose/for-root-async` — Connect with `MongooseModule.forRootAsync()` + `ConfigService`, and register models per feature with `MongooseModule.forFeature()`.
- **SHOULD** `mongoose/schema-classes` — Define schemas with `@Schema()` / `@Prop()` + `SchemaFactory.createForClass()`, matching the project's existing style.
- **SHOULD** `mongoose/lean-reads` — Use `.lean()` on read-only queries. It returns plain objects and is much cheaper than hydrated documents.
- **SHOULD** `mongoose/indexes-in-schema` — Declare indexes in the schema. Set `autoIndex: false` in production and build indexes through a deploy step.
- **SHOULD** `mongoose/validate-object-id` — Validate ObjectId route params (for example a `ParseObjectIdPipe` using `isValidObjectId`) so bad input returns 400 instead of a `CastError` 500.
- **SHOULD** `mongoose/map-duplicate-key` — Map duplicate key errors (`code === 11000`) to `ConflictException`.
- **CONSIDER** `mongoose/migrations` — Use `migrate-mongo` or a similar tool for data and shape migrations once the schema has production data.

## When to Deviate

- Single-document atomic operations (`findOneAndUpdate` with `$inc` or `$set`) → no transaction needed.

## Example

```typescript
// users/schemas/user.schema.ts
@Schema({
  timestamps: true,
  toJSON: {
    transform: (_doc, ret) => {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.__v;
      delete ret.password;
      return ret;
    },
  },
})
export class User {
  @Prop({ required: true, unique: true, lowercase: true }) email: string;
  @Prop({ required: true, select: false }) password: string;
  @Prop({ index: true }) tenantId: string;
}
export const UserSchema = SchemaFactory.createForClass(User);

// users/users.repository.ts
@Injectable()
export class UsersRepository {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  findById(id: string): Promise<User | null> {
    return this.users.findById(id).lean().exec();
  }
}
```

```typescript
// Transaction (replica set required)
const session = await this.connection.startSession();
try {
  await session.withTransaction(async () => {
    await this.orders.create([{ ... }], { session });
    await this.inventory.updateOne({ _id }, { $inc: { stock: -1 } }, { session });
  });
} finally {
  await session.endSession();
}
```

**Testing:** use `mongodb-memory-server` (`MongoMemoryReplSet` when the code uses transactions), or `getModelToken(User.name)` with a mock for pure unit tests.

**Health:** `MongooseHealthIndicator.pingCheck('mongodb')` from `@nestjs/terminus`.

## See Also

- `core/data-access.md`
- `core/validation.md`
- `core/multi-tenancy.md`
- `core/health-checks.md`
