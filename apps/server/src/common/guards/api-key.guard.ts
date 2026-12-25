import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";

export interface AuthenticatedRequest extends Request {
  ownerId?: string;
}

/**
 * Reads `x-api-key` (or Bearer token) and binds `request.ownerId`.
 * When `KONOMIS_API_KEY` is unset in local dev, falls back to the `"local"` owner.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const configuredKey = this.config.get<string>("KONOMIS_API_KEY")?.trim();

    if (!configuredKey) {
      request.ownerId = "local";
      return true;
    }

    const headerKey = request.header("x-api-key")?.trim();
    const authHeader = request.header("authorization");
    const bearerKey = authHeader?.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : undefined;

    const providedKey = headerKey || bearerKey;
    if (!providedKey || providedKey !== configuredKey) {
      throw new UnauthorizedException("Invalid or missing API key");
    }

    request.ownerId = "owner";
    return true;
  }
}
