import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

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

    const resp = await firstValueFrom(
      this.http.post(url, body, { headers, timeout }),
    );
    const payload = resp.data as {
      status?: unknown;
      mensagens?: unknown;
      dados?: string;
    };

    let dadosParsed: unknown = undefined;
    if (payload?.dados && typeof payload.dados === 'string') {
      try {
        dadosParsed = JSON.parse(payload.dados);
      } catch {
        /* noop */
      }
    }

    return {
      status: payload?.status as number | string | undefined,
      mensagens: payload?.mensagens,
      dados: dadosParsed,
      bruto: resp.data,
    };
  }
}
