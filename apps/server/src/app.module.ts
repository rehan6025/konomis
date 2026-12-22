import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { CheckpointsModule } from "./checkpoints/checkpoints.module.js";
import { DbModule } from "./db/db.module.js";
import { HealthModule } from "./health/health.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "apps/server/.env"],
    }),
    DbModule,
    HealthModule,
    CheckpointsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
