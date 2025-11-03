// src/delegacao/delegacao.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';

type DelegacaoEntry = {
  token: string;
  scope?: string;
  expiresAt?: string; // ISO 8601; se ausente, assume válido
};

type DelegacoesStore = Record<string, DelegacaoEntry>;

@Injectable()
export class DelegacaoService {
  private readonly logger = new Logger(DelegacaoService.name);
  private readonly headerName: string;
  private readonly store: DelegacoesStore;

  constructor(private readonly config: ConfigService) {
    this.headerName =
      this.config.get<string>('DELEGACAO_HEADER_NAME') ??
      'autenticar_procurador_token';

    this.store = this.loadStore();
  }

  getHeaderName(): string {
    return this.headerName;
  }

  /**
   * Retorna token de delegação válido para o CNPJ informado.
   * Se não houver ou estiver expirado, retorna undefined.
   */
  getTokenFor(cnpjContribuinte: string): DelegacaoEntry | undefined {
    const key = (cnpjContribuinte || '').replace(/\D/g, '');
    if (key.length !== 14) return undefined;

    const entry = this.store[key];
    if (!entry || !entry.token || entry.token.trim().length === 0) {
      return undefined;
    }

    if (entry.expiresAt) {
      const exp = Date.parse(entry.expiresAt);
      if (!Number.isNaN(exp) && exp <= Date.now()) {
        this.logger.warn(
          `Token de delegação expirado para CNPJ ${key} (expiresAt=${entry.expiresAt})`,
        );
        return undefined;
      }
    }

    return entry;
  }

  private loadStore(): DelegacoesStore {
    const path = this.config.get<string>('DELEGACOES_STORE_PATH');
    if (!path) {
      this.logger.log(
        'DELEGACOES_STORE_PATH não definido — usando store vazio (sem delegações).',
      );
      return {};
    }

    try {
      const raw = fs.readFileSync(path, { encoding: 'utf-8' });
      const parsed = JSON.parse(raw) as unknown;

      // Validação leve e segura
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const ok: DelegacoesStore = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (
            v &&
            typeof v === 'object' &&
            'token' in v &&
            typeof (v as DelegacaoEntry).token === 'string'
          ) {
            ok[k.replace(/\D/g, '')] = {
              token: (v as DelegacaoEntry).token,
              scope:
                'scope' in v && typeof (v as DelegacaoEntry).scope === 'string'
                  ? (v as DelegacaoEntry).scope
                  : undefined,
              expiresAt:
                'expiresAt' in v &&
                typeof (v as DelegacaoEntry).expiresAt === 'string'
                  ? (v as DelegacaoEntry).expiresAt
                  : undefined,
            };
          }
        }
        this.logger.log(
          `Delegações carregadas: ${Object.keys(ok).length} entr${
            Object.keys(ok).length === 1 ? 'ada' : 'adas'
          }.`,
        );
        return ok;
      }
    } catch (e) {
      this.logger.warn(
        `Falha ao carregar delegações de ${path}: ${(e as Error).message}`,
      );
    }
    return {};
  }
}
