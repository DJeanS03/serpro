// src/pgdasd/pgdasd.service.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../serpro/auth.service';
import { firstValueFrom } from 'rxjs';

type Mensagem = { codigo: string; texto: string };

interface IntegraResposta {
  status: number;
  dados?: string;
  mensagens?: Mensagem[];
  responseId?: string;
  responseDateTime?: string;
}

type Envelope = {
  contratante: { numero: string; tipo: number };
  autorPedidoDados: { numero: string; tipo: number };
  contribuinte: { numero: string; tipo: number };
  pedidoDados: {
    idSistema: 'PGDASD';
    idServico: string;
    versaoSistema: '1.0';
    dados: string; // JSON serializado
  };
};

@Injectable()
export class PgdasdService {
  constructor(
    private readonly http: HttpService,
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  private buildEnvelope(
    cnpj: string,
    idServico: string,
    dadosObj: Record<string, string>,
  ): Envelope {
    const dadosStr = JSON.stringify(dadosObj);
    return {
      contratante: { numero: cnpj, tipo: 2 },
      autorPedidoDados: { numero: cnpj, tipo: 2 },
      contribuinte: { numero: cnpj, tipo: 2 },
      pedidoDados: {
        idSistema: 'PGDASD',
        idServico,
        versaoSistema: '1.0',
        dados: dadosStr,
      },
    };
  }

  private async postConsultar(envelope: Envelope) {
    const headers = await this.auth.getAuthHeaders();
    const xTag = `${this.config.get<string>('REQUEST_TAG_PREFIX') ?? 'PGDASD'}-${Date.now().toString().slice(-7)}`;
    const { data } = await firstValueFrom(
      this.http.post<IntegraResposta>('/Consultar', envelope, {
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'X-Request-Tag': xTag,
        },
      }),
    );
    return data;
  }

  async listarPorAno(cnpj: string, anoCalendario: string) {
    const envelope = this.buildEnvelope(cnpj, 'CONSDECLARACAO13', {
      anoCalendario,
    });
    const resp = await this.postConsultar(envelope);

    if (resp.status !== 200) {
      throw new BadRequestException({
        status: resp.status,
        mensagens: resp.mensagens,
      });
    }
    const dados = resp.dados ? JSON.parse(resp.dados) : null;
    return { ...dados, mensagens: resp.mensagens ?? [] };
  }

  async ultimaDoPeriodo(cnpj: string, periodoApuracao: string) {
    const envelope = this.buildEnvelope(cnpj, 'CONSULTIMADECREC14', {
      periodoApuracao,
    });
    const resp = await this.postConsultar(envelope);

    if (resp.status !== 200) {
      throw new BadRequestException({
        status: resp.status,
        mensagens: resp.mensagens,
      });
    }
    const dados = resp.dados ? JSON.parse(resp.dados) : {};
    return { ...dados, mensagens: resp.mensagens ?? [] };
  }

  async obterPdfs(cnpj: string, numeroDeclaracao: string) {
    const envelope = this.buildEnvelope(cnpj, 'CONSDECREC15', {
      numeroDeclaracao,
    });
    const resp = await this.postConsultar(envelope);

    if (resp.status !== 200) {
      throw new BadRequestException({
        status: resp.status,
        mensagens: resp.mensagens,
      });
    }
    if (!resp.dados) {
      return { dados: null, mensagens: resp.mensagens ?? [] };
    }
    const dados = JSON.parse(resp.dados);
    return { ...dados, mensagens: resp.mensagens ?? [] };
  }
}
