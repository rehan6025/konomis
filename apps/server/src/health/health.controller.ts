import {
    Controller,
    Get,
    Inject,
    ServiceUnavailableException,
} from "@nestjs/common";
import { sql } from "drizzle-orm";
import type { Redis } from "ioredis";
import { DRIZZLE, REDIS, type DrizzleDb } from "../db/db.module.js";

@Controller("health")
export class HealthController {
    constructor(
        @Inject(DRIZZLE) private readonly db: DrizzleDb,
        @Inject(REDIS) private readonly redis: Redis,
    ) { }

    @Get()
    async check() {
        try {
            await this.db.execute(sql`SELECT 1`);
            const pong = await this.redis.ping();

            return {
                status: "ok",
                postgres: "up",
                redis: pong === "PONG" ? "up" : "degraded",
            };
        } catch (err) {
            throw new ServiceUnavailableException({
                status: "error",
                message: err instanceof Error ? err.message : "Dependency check failed",
            });
        }
    }
}