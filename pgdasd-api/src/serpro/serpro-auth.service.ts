import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import * as fs from 'node:fs';
import * as https from 'node:https';

type TokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
};

type AuthenticateResponse = {
  jwt_token?: string;
  token?: string;
};

type Cached<T> = { value: T; expiresAt: number };

@Injectable()
export class SerproAuthService {
  private accessCache?: Cached<string>;
  private jwtCacheByCnpj = new Map<string, Cached<string>>();

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  private get basicAuth(): string {
    const id = this.config.get<string>('CLIENT_ID')!;
    const secret = this.config.get<string>('CLIENT_SECRET')!;
    const b64 = Buffer.from(`${id}:${secret}`).toString('base64');
    return `Basic ${b64}`;
  }

  private now(): number {
    return Date.now();
  }

  private ttl(ms: number): number {
    return this.now() + ms;
  }

  async getAccessToken(): Promise<string> {
    const ttlS = Number(this.config.get<string>('AUTH_CACHE_TTL_S') ?? '270');
    if (this.accessCache && this.accessCache.expiresAt > this.now()) {
      return this.accessCache.value;
    }

    const url = this.config.get<string>('TOKEN_URL')!;
    const headers = {
      Authorization: this.basicAuth,
      'Content-Type': 'application/x-www-form-urlencoded',
    };

    const body = new URLSearchParams({
      grant_type: 'client_credentials',
    }).toString();

    const resp = await firstValueFrom(
      this.http.post<TokenResponse>(url, body, { headers }),
    );

    if (!resp.data?.access_token) {
      throw new InternalServerErrorException(
        'Falha ao obter access_token do /token',
      );
    }

    this.accessCache = {
      value: resp.data.access_token,
      // margem de segurança (80% da validade declarada ou ttl fixo)
      expiresAt: this.ttl(
        Math.max(1000 * (resp.data.expires_in ?? 300) * 0.8, ttlS * 1000),
      ),
    };

    return this.accessCache.value;
  }

  async getJwt(cnpjContratante: string): Promise<string> {
    const cache = this.jwtCacheByCnpj.get(cnpjContratante);
    if (cache && cache.expiresAt > this.now()) {
      return cache.value;
    }

    const access = await this.getAccessToken();

    const authUrl = this.config.get<string>('AUTH_URL')!;
    const roleType = this.config.get<string>('ROLE_TYPE') ?? 'TERCEIROS';
    const timeout = Number(
      this.config.get<string>('REQUEST_TIMEOUT_MS') ?? '20000',
    );

    const pfxPath = this.config.get<string>('PFX_PATH')!;
    const pfxPass = this.config.get<string>('PFX_PASSWORD')!;
    const pfxBuf = fs.readFileSync(pfxPath);

    const agent = new https.Agent({
      pfx: pfxBuf,
      passphrase: pfxPass,
      rejectUnauthorized: true,
    });

    const headers = {
      Authorization: this.basicAuth, // ATENÇÃO: Basic aqui
      'Role-Type': roleType,
      'Content-Type': 'application/json',
    };

    const body = {
      tokenAutorizacao: access,
      cnpj: cnpjContratante,
      decrypt: 'true',
    };

    const resp = await firstValueFrom(
      this.http.post<AuthenticateResponse>(authUrl, body, {
        headers,
        httpsAgent: agent,
        timeout,
      }),
    );

    const jwt = resp.data?.jwt_token ?? resp.data?.token;
    if (!jwt) {
      throw new InternalServerErrorException(
        'Falha ao obter jwt_token do /authenticate',
      );
    }

    // cache do JWT — mesmo TTL do access token pra simplificar
    const ttlS = Number(this.config.get<string>('AUTH_CACHE_TTL_S') ?? '270');
    this.jwtCacheByCnpj.set(cnpjContratante, {
      value: jwt,
      expiresAt: this.ttl(ttlS * 1000),
    });

    return jwt;
  }
}
