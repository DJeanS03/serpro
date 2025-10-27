// src/serpro/auth.service.ts
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import * as https from 'https';
import * as fs from 'fs';
import * as crypto from 'crypto';

interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  jwt_token: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private accessToken: string | null = null;
  private jwtToken: string | null = null;
  private expiresAt: number | null = null;

  private authClient: AxiosInstance;

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {
    const pfxPath = this.config.getOrThrow<string>('SERPRO_CERT_PFX_PATH');
    const passphrase = this.config.getOrThrow<string>(
      'SERPRO_CERT_PFX_PASSWORD',
    );

    if (!fs.existsSync(pfxPath)) {
      throw new Error(`SERPRO_CERT_PFX_PATH não encontrado: ${pfxPath}`);
    }

    const agent = new https.Agent({
      pfx: fs.readFileSync(pfxPath),
      passphrase,
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
      keepAlive: true,
      secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT,
    });

    this.authClient = axios.create({
      baseURL: this.config.getOrThrow<string>('SERPRO_AUTH_URL'),
      timeout: 30000,
      httpsAgent: agent,
      headers: {
        'Role-Type': this.config.getOrThrow<string>('SERPRO_ROLE_TYPE'),
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization:
          'Basic ' +
          Buffer.from(
            `${this.config.getOrThrow<string>('SERPRO_CONSUMER_KEY')}:${this.config.getOrThrow<string>('SERPRO_CONSUMER_SECRET')}`,
            'ascii',
          ).toString('base64'),
      },
      validateStatus: () => true,
    });
  }

  private isValid(): boolean {
    if (!this.accessToken || !this.jwtToken || !this.expiresAt) return false;
    const now = Math.floor(Date.now() / 1000);
    return now < this.expiresAt - 60;
  }

  async ensureTokens(): Promise<void> {
    if (this.isValid()) return;

    this.logger.log('Solicitando tokens ao SERPRO...');
    try {
      const params = new URLSearchParams({ grant_type: 'client_credentials' });
      const resp = await this.authClient.post<TokenResponse>(
        '',
        params.toString(),
      );

      if (
        resp.status !== 200 ||
        !resp.data?.access_token ||
        !resp.data?.jwt_token
      ) {
        this.logger.error(
          `Auth falhou: status=${resp.status} data=${JSON.stringify(resp.data)}`,
        );
        throw new InternalServerErrorException('Falha ao autenticar no SERPRO');
      }

      const data = resp.data;
      this.accessToken = data.access_token;
      this.jwtToken = data.jwt_token;
      const now = Math.floor(Date.now() / 1000);
      this.expiresAt = now + (data.expires_in ?? 3600);
      this.logger.log(`Tokens recebidos. Expiram em ~${data.expires_in}s`);
    } catch (e: unknown) {
      const err = e as Error & {
        code?: string;
        response?: { status?: number; data?: unknown };
      };
      this.logger.error(
        `Falha ao autenticar no SERPRO: ${err.message} ` +
          (err.code ? `| code=${err.code} ` : '') +
          (err.response
            ? `| status=${err.response.status} data=${JSON.stringify(err.response.data)}`
            : ''),
      );
      throw new InternalServerErrorException('Falha ao autenticar no SERPRO');
    }
  }

  async getAuthHeaders(): Promise<Record<string, string>> {
    await this.ensureTokens();
    return {
      Authorization: `Bearer ${this.accessToken as string}`,
      jwt_token: this.jwtToken as string,
    };
  }
}
