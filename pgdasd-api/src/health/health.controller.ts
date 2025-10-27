import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SerproAuthService } from '../serpro/serpro-auth.service';
import * as fs from 'node:fs';

const maskCnpj = (v?: string | null) =>
  v ? v.replace(/\d(?=\d{2})/g, '*') : v;

@Controller()
export class HealthController {
  constructor(
    private readonly config: ConfigService,
    private readonly auth: SerproAuthService,
  ) {}

  @Get('health')
  health() {
    return { ok: true, ts: new Date().toISOString() };
  }

  @Get('health/env')
  env() {
    const vars = {
      CLIENT_ID: !!this.config.get<string>('CLIENT_ID'),
      CLIENT_SECRET: !!this.config.get<string>('CLIENT_SECRET'),
      ROLE_TYPE: this.config.get<string>('ROLE_TYPE'),
      TOKEN_URL: this.config.get<string>('TOKEN_URL'),
      AUTH_URL: this.config.get<string>('AUTH_URL'),
      BASE_URL: this.config.get<string>('BASE_URL'),
      CNPJ_CONTRATANTE: maskCnpj(
        this.config.get<string>('CNPJ_CONTRATANTE') ?? null,
      ),
      PFX_PATH: this.config.get<string>('PFX_PATH'),
      REQUEST_TIMEOUT_MS: this.config.get<string>('REQUEST_TIMEOUT_MS'),
      AUTH_CACHE_TTL_S: this.config.get<string>('AUTH_CACHE_TTL_S'),
    };
    const pfxPath = this.config.get<string>('PFX_PATH') ?? '';
    const pfxExists = pfxPath ? fs.existsSync(pfxPath) : false;
    return { vars, pfxExists };
  }

  @Get('health/pfx')
  pfx() {
    const pfxPath = this.config.get<string>('PFX_PATH') ?? '';
    const exists = pfxPath ? fs.existsSync(pfxPath) : false;
    let size = 0;
    let readable = false;
    if (exists) {
      const buf = fs.readFileSync(pfxPath);
      size = buf.length;
      readable = size > 0;
    }
    return { pfxPath, exists, size, readable };
  }

  @Get('health/serpro')
  async serpro() {
    try {
      const access = await this.auth.getAccessToken();
      const cnpjContratante = this.config.get<string>('CNPJ_CONTRATANTE') ?? '';
      let jwt = '';
      if (cnpjContratante) {
        jwt = await this.auth.getJwt(cnpjContratante);
      }
      return {
        access_len: access.length,
        jwt_len: jwt ? jwt.length : 0,
        cnpjContratante: maskCnpj(cnpjContratante),
      };
    } catch (e: unknown) {
      const err = e as any;
      const status = err?.response?.status ?? null;
      const data = err?.response?.data ?? null;
      const message = err?.message ?? String(err);
      // Não lançamos erro: retornamos diagnóstico para não virar 500
      return { error: true, message, status, data };
    }
  }
}
