// src/serpro/serpro-consulta.service.ts
import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import type { AxiosError, AxiosResponse } from 'axios';

type ConsultarInput = {
  cnpjContratante: string;
  cnpjContribuinte: string;
  idServico:
    | 'CONSDECLARACAO13'
    | 'CONSULTIMADECREC14'
    | 'CONSDECREC15'
    | (string & {});
  dadosString: string; // SEMPRE string JSON (com aspas escapadas)
};

type ConsultarRetorno = {
  status?: number | string;
  mensagens?: unknown;
  dados?: unknown; // objeto já parseado
  bruto?: unknown; // resposta bruta (opcional)
};

@Injectable()
export class SerproConsultaService {
  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  private requestTag(): string {
    return `PGDASD-${Date.now()}`;
  }

  private static isAxiosError(e: unknown): e is AxiosError {
    return (
      typeof e === 'object' &&
      e !== null &&
      (e as AxiosError).isAxiosError === true
    );
  }

  private static mapNetworkErrorToHttp(e: AxiosError): HttpException {
    // Sem response → erro de transporte/timeout/DNS/etc.
    const code = (e.code ?? '').toUpperCase();

    // Timeout do Axios (inclui ECONNABORTED)
    if (code === 'ECONNABORTED') {
      return new HttpException(
        {
          message: 'Timeout ao contatar o serviço SERPRO.',
          upstream: 'SERPRO',
        },
        HttpStatus.GATEWAY_TIMEOUT,
      );
    }

    // Alguns códigos comuns de rede
    const networkCodes = new Set([
      'ENOTFOUND',
      'ECONNREFUSED',
      'EAI_AGAIN',
      'EHOSTUNREACH',
      'ECONNRESET',
    ]);
    if (networkCodes.has(code)) {
      return new HttpException(
        {
          message: 'Falha de rede ao contatar o serviço SERPRO.',
          upstream: 'SERPRO',
          code,
        },
        HttpStatus.BAD_GATEWAY,
      );
    }

    // Fallback para erros de transporte desconhecidos
    return new HttpException(
      {
        message: 'Erro ao contatar o serviço SERPRO.',
        upstream: 'SERPRO',
        code: code || undefined,
      },
      HttpStatus.BAD_GATEWAY,
    );
  }

  async consultar(
    tokens: { access: string; jwt: string },
    input: ConsultarInput,
  ): Promise<ConsultarRetorno> {
    const baseUrl = this.config.get<string>('BASE_URL')!;
    const url = `${baseUrl}/Consultar`;
    const timeout = Number(
      this.config.get<string>('REQUEST_TIMEOUT_MS') ?? '20000',
    );

    const headers = {
      Authorization: `Bearer ${tokens.access}`, // Bearer aqui
      jwt_token: tokens.jwt, // token puro
      'Content-Type': 'application/json',
      'X-Request-Tag': this.requestTag(),
    };

    const body = {
      contratante: { numero: input.cnpjContratante, tipo: 2 },
      autorPedidoDados: { numero: input.cnpjContratante, tipo: 2 },
      contribuinte: { numero: input.cnpjContribuinte, tipo: 2 },
      pedidoDados: {
        idSistema: 'PGDASD',
        idServico: input.idServico,
        versaoSistema: '1.0',
        dados: input.dadosString, // STRING JSON!
      },
    };

    try {
      const resp: AxiosResponse<{
        status?: unknown;
        mensagens?: unknown;
        dados?: string;
      }> = await firstValueFrom(
        this.http.post(url, body, { headers, timeout }),
      );

      const payload = resp.data;

      let dadosParsed: unknown = undefined;
      if (payload?.dados && typeof payload.dados === 'string') {
        try {
          dadosParsed = JSON.parse(payload.dados);
        } catch {
          // noop: mantém bruto se parsing falhar
        }
      }

      return {
        status: payload?.status as number | string | undefined,
        mensagens: payload?.mensagens,
        dados: dadosParsed,
        bruto: resp.data,
      };
    } catch (err: unknown) {
      if (SerproConsultaService.isAxiosError(err)) {
        // Se o SERPRO respondeu com status/corpo, propaga 1:1
        if (err.response) {
          const status = err.response.status ?? HttpStatus.BAD_GATEWAY;
          // Não manipular/ocultar o payload do SERPRO
          const data = err.response.data ?? {
            message: 'Erro retornado pelo SERPRO.',
          };
          throw new HttpException(data, status);
        }
        // Sem response → erro de transporte (timeout/rede)
        throw SerproConsultaService.mapNetworkErrorToHttp(err);
      }

      // Erro não-Axios (incomum): converte para 502 genérico
      throw new HttpException(
        { message: 'Falha inesperada ao consultar o SERPRO.' },
        HttpStatus.BAD_GATEWAY,
      );
    }
  }
}
