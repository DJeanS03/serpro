// src/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './serpro/auth.service';
import * as fs from 'fs';

@Controller('health')
export class HealthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Get('auth')
  async authHealth() {
    await this.auth.ensureTokens();
    return { ok: true };
  }

  @Get('config')
  configHealth() {
    const pfxPath = this.config.get<string>('SERPRO_CERT_PFX_PATH');
    return {
      baseUrl: this.config.get('SERPRO_BASE_URL'),
      authUrl: this.config.get('SERPRO_AUTH_URL'),
      roleType: this.config.get('SERPRO_ROLE_TYPE'),
      pfxPath,
      pfxExists: Boolean(pfxPath && fs.existsSync(pfxPath)),
      defaultCnpj: this.config.get('DEFAULT_CNPJ'),
    };
  }
}
