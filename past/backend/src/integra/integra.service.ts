// src/integra/integra.service.ts
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import axios, { AxiosInstance, AxiosResponse } from 'axios';
import {
  DeclaracaoReciboPayload,
  ExtratoDas,
  GerarDasResult,
  ListaDeclaracoesAno,
} from './pgdas.types';
import { HttpResponse } from '../serpro/serpro.service'; // já existe no seu projeto

type TokenResponse = {
  token_type: 'Bearer';
  access_token: string;
  expires_in: number;
  scope?: string;
};

@Injectable()
export class IntegraService {
  private readonly http: AxiosInstance;
  private tokenCache?: { token: string; expAt: number };

  constructor() {
    const baseURL =
      process.env.INTEGRA_HOST ?? 'https://gateway.apiserpro.serpro.gov.br';
    const timeout = Number(process.env.INTEGRA_DEFAULT_TIMEOUT_MS ?? 45000);
    this.http = axios.create({ baseURL, timeout, responseType: 'json' });
  }

  private isTokenValid(): boolean {
    if (!this.tokenCache) return false;
    return Date.now() < this.tokenCache.expAt - 5_000;
  }

  async getAccessToken(force = false): Promise<string> {
    if (!force && this.isTokenValid()) return this.tokenCache!.token;

    const clientB64 = process.env.INTEGRA_CLIENT_B64;
    const tokenPath = process.env.INTEGRA_TOKEN_PATH ?? '/token';
    if (!clientB64) {
      throw new InternalServerErrorException(
        'INTEGRA_CLIENT_B64 ausente (.env)',
      );
    }

    const res: AxiosResponse<TokenResponse> = await this.http.post(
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
        `Falha ao obter token Integra (status ${res.status})`,
      );
    }

    const { access_token, expires_in } = res.data;
    this.tokenCache = {
      token: access_token,
      expAt: Date.now() + expires_in * 1000,
    };
    return access_token;
  }

  /** Interpola placeholders {cnpj},{ano},{mes} em um path de .env */
  private buildPathFromTemplate(
    template: string,
    p: Record<string, string>,
  ): string {
    let out = template;
    Object.entries(p).forEach(([k, v]) => {
      out = out.replaceAll(`{${k}}`, encodeURIComponent(v));
    });
    return out;
  }

  private mapResponse<T>(res: AxiosResponse<T>): HttpResponse<T> {
    const headers: Record<string, string | string[] | undefined> = {};
    for (const [k, v] of Object.entries(
      res.headers as Record<string, unknown>,
    )) {
      if (typeof v === 'string' || Array.isArray(v)) {
        headers[k.toLowerCase()] = v as string | string[];
      } else {
        headers[k.toLowerCase()] = String(v);
      }
    }
    return { status: res.status, data: res.data, headers };
  }

  /** Consultar última declaração + recibo (PDFs em Base64) */
  async consultarUltimaDeclaracaoRecibo(
    cnpj: string,
  ): Promise<HttpResponse<DeclaracaoReciboPayload>> {
    const pathTpl = process.env.INTEGRA_PGDAS_ULTIMA_PATH;
    if (!pathTpl || pathTpl.trim().length === 0) {
      throw new InternalServerErrorException(
        'INTEGRA_PGDAS_ULTIMA_PATH ausente (.env)',
      );
    }
    const path = this.buildPathFromTemplate(pathTpl, { cnpj });
    const token = await this.getAccessToken();
    const res = await this.http.get<DeclaracaoReciboPayload>(path, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return this.mapResponse(res);
  }

  /** Consultar declaração + recibo por competência (YYYY-MM) */
  async consultarPorCompetencia(
    cnpj: string,
    ano: string,
    mes: string,
  ): Promise<HttpResponse<DeclaracaoReciboPayload>> {
    const pathTpl = process.env.INTEGRA_PGDAS_PORCOMP_PATH;
    if (!pathTpl || pathTpl.trim().length === 0) {
      throw new InternalServerErrorException(
        'INTEGRA_PGDAS_PORCOMP_PATH ausente (.env)',
      );
    }
    const path = this.buildPathFromTemplate(pathTpl, { cnpj, ano, mes });
    const token = await this.getAccessToken();
    const res = await this.http.get<DeclaracaoReciboPayload>(path, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return this.mapResponse(res);
  }

  /** Listar declarações por ano (competências disponíveis) */
  async consultarPorAno(
    cnpj: string,
    ano: string,
  ): Promise<HttpResponse<ListaDeclaracoesAno>> {
    const pathTpl = process.env.INTEGRA_PGDAS_PORANO_PATH;
    if (!pathTpl || pathTpl.trim().length === 0) {
      throw new InternalServerErrorException(
        'INTEGRA_PGDAS_PORANO_PATH ausente (.env)',
      );
    }
    const path = this.buildPathFromTemplate(pathTpl, { cnpj, ano });
    const token = await this.getAccessToken();
    const res = await this.http.get<ListaDeclaracoesAno>(path, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return this.mapResponse(res);
  }

  /** (Opcional) Consultar extrato do DAS por competência */
  async consultarExtratoDas(
    cnpj: string,
    ano: string,
    mes: string,
  ): Promise<HttpResponse<ExtratoDas>> {
    const pathTpl = process.env.INTEGRA_PGDAS_EXTRATO_DAS_PATH;
    if (!pathTpl || pathTpl.trim().length === 0) {
      throw new InternalServerErrorException(
        'INTEGRA_PGDAS_EXTRATO_DAS_PATH ausente (.env)',
      );
    }
    const path = this.buildPathFromTemplate(pathTpl, { cnpj, ano, mes });
    const token = await this.getAccessToken();
    const res = await this.http.get<ExtratoDas>(path, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return this.mapResponse(res);
  }

  /** (Opcional) Gerar DAS por competência */
  async gerarDas(
    cnpj: string,
    ano: string,
    mes: string,
  ): Promise<HttpResponse<GerarDasResult>> {
    const pathTpl = process.env.INTEGRA_PGDAS_GERAR_DAS_PATH;
    if (!pathTpl || pathTpl.trim().length === 0) {
      throw new InternalServerErrorException(
        'INTEGRA_PGDAS_GERAR_DAS_PATH ausente (.env)',
      );
    }
    const path = this.buildPathFromTemplate(pathTpl, { cnpj, ano, mes });
    const token = await this.getAccessToken();
    const res = await this.http.post<GerarDasResult>(path, null, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true,
    });
    return this.mapResponse(res);
  }
}
