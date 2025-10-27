// src/serpro/serpro.service.ts
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios, { AxiosInstance, AxiosResponse } from 'axios';

type TokenResponse = {
  token_type: 'Bearer';
  access_token: string;
  expires_in: number;
  scope?: string;
};

/** Tipo de retorno "público", sem tipos internos do Axios */
export type HttpResponse<T = unknown> = {
  status: number;
  data: T;
  headers: Record<string, string | string[] | undefined>;
};

@Injectable()
export class SerproService {
  private readonly http: AxiosInstance;
  private tokenCache?: { token: string; expAt: number };

  constructor() {
    const baseURL =
      process.env.SERPRO_HOST ?? 'https://gateway.apiserpro.serpro.gov.br';
    const timeout = Number(process.env.SERPRO_DEFAULT_TIMEOUT_MS ?? 15000);
    this.http = axios.create({ baseURL, timeout, responseType: 'json' });
  }

  private isTokenValid(): boolean {
    if (!this.tokenCache) return false;
    return Date.now() < this.tokenCache.expAt - 5_000;
  }

  async getAccessToken(force = false): Promise<string> {
    if (!force && this.isTokenValid()) return this.tokenCache!.token;

    const clientB64 =
      'YWZ5ZjRScnk4Nm9Hc0RLbW5EaDN2aTlKcEZBYTpybkZTbnViUXFLZk5ZOXp5a1VUX2ZiVG1mU1Fh';
    const tokenPath = process.env.SERPRO_TOKEN_PATH ?? '/token';
    if (!clientB64) {
      throw new InternalServerErrorException(
        'SERPRO_CLIENT_B64 ausente (.env)',
      );
    }

    const res: AxiosResponse<TokenResponse> =
      await this.http.post<TokenResponse>(
        tokenPath,
        'grant_type=client_credentials',
        {
          headers: {
            Authorization: `Basic ${clientB64}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          validateStatus: () => true,
        },
      );

    if (res.status !== 200 || !res.data?.access_token) {
      throw new InternalServerErrorException(
        `Falha ao obter token (status ${res.status})`,
      );
    }

    const { access_token, expires_in } = res.data;
    this.tokenCache = {
      token: access_token,
      expAt: Date.now() + expires_in * 1000,
    };
    return access_token;
  }

  async consultarFaturamento<T = unknown>(
    tokenAutorizacao: string,
    cnpj: string,
    accessToken?: string,
  ): Promise<HttpResponse<T>> {
    const token = accessToken ?? (await this.getAccessToken());
    const url = `/consulta-faturamento/v1/Consultar/${tokenAutorizacao}/${cnpj}`;

    const res: AxiosResponse<T> = await this.http.get<T>(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      validateStatus: () => true,
    });

    // converte os headers do Axios (RawAxiosHeaders) para um Record simples
    const headers: Record<string, string | string[] | undefined> = {};
    for (const [k, v] of Object.entries(
      res.headers as Record<string, unknown>,
    )) {
      headers[k.toLowerCase()] =
        typeof v === 'string' || Array.isArray(v) ? (v as any) : String(v);
    }

    return { status: res.status, data: res.data, headers };
  }
}
