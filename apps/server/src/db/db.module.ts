import { Global, Inject, Module, type OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Redis } from "ioredis";
import { Pool } from "pg";
import * as schema from "./schema.js";

export const PG_POOL = Symbol("PG_POOL");
export const DRIZZLE = Symbol("DRIZZLE");
export const REDIS = Symbol("REDIS");

export type DrizzleDb = NodePgDatabase<typeof schema>;

@Global()
@Module({
    providers: [
        {
            provide: PG_POOL,
            inject: [ConfigService],
            useFactory: (config: ConfigService) =>
                new Pool({
                    connectionString: config.getOrThrow<string>("DATABASE_URL"),
                }),
        },
        {
            provide: DRIZZLE,
            inject: [PG_POOL],
            useFactory: (pool: Pool): DrizzleDb => drizzle(pool, { schema }),
        },
        {
            provide: REDIS,
            inject: [ConfigService],
            useFactory: (config: ConfigService) =>
                new Redis({
                    host: config.getOrThrow<string>("REDIS_HOST"),
                    port: Number(config.getOrThrow<string>("REDIS_PORT")),
                }),
        },
    ],
    exports: [DRIZZLE, REDIS],
})
export class DbModule implements OnModuleDestroy {
    constructor(
        @Inject(PG_POOL) private readonly pool: Pool,
        @Inject(REDIS) private readonly redis: Redis,
    ) { }

    async onModuleDestroy() {
        await Promise.all([this.pool.end(), this.redis.quit()]);
    }
}