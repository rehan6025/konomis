import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";
import { sql } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/db.module.js";

@Controller("health")
export class HealthController {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  @Get()
  async check() {
    try {
      await this.db.execute(sql`SELECT 1`);

      return {
        status: "ok",
        postgres: "up",
      };
    } catch (err) {
      throw new ServiceUnavailableException({
        status: "error",
        message: err instanceof Error ? err.message : "Database check failed",
      });
    }
  }
}
