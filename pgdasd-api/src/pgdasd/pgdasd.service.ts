import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SerproAuthService } from '../serpro/serpro-auth.service';
import { SerproConsultaService } from '../serpro/serpro-consulta.service';
import { ListarPeriodosDto } from './dto/listar-periodos.dto';
import { BaixarArquivosDto } from './dto/baixar-arquivos.dto';

type PeriodoItem = { pa: string; numeroDeclaracao: string | null };

@Injectable()
export class PgdasdService {
  constructor(
    private readonly auth: SerproAuthService,
    private readonly consulta: SerproConsultaService,
    private readonly config: ConfigService,
  ) {}

  private resolveContratante(input?: string): string {
    const env = this.config.get<string>('CNPJ_CONTRATANTE') ?? '';
    const cnpj = input && input.trim().length > 0 ? input : env;
    if (!cnpj) {
      throw new BadRequestException(
        'CNPJ do contratante não informado (env CNPJ_CONTRATANTE ausente).',
      );
    }
    return cnpj;
  }

  async listarPeriodos(dto: ListarPeriodosDto) {
    const contratante = this.resolveContratante(dto.cnpjContratante);
    const access = await this.auth.getAccessToken();
    const jwt = await this.auth.getJwt(contratante);

    // 13: lista de períodos do ano
    const dados13 = JSON.stringify({ anoCalendario: dto.ano });
    const ret13 = await this.consulta.consultar(
      { access, jwt },
      {
        cnpjContratante: contratante,
        cnpjContribuinte: dto.cnpjContribuinte,
        idServico: 'CONSDECLARACAO13',
        dadosString: dados13,
      },
    );

    // Estrutura típica: { anoCalendario, periodos: [ { periodoApuracao, operacoes? } ] }
    const data13 = (ret13.dados ?? {}) as {
      periodos?: Array<{ periodoApuracao?: string }>;
    };
    const pas = (data13.periodos ?? [])
      .map((p) => p.periodoApuracao)
      .filter((v): v is string => !!v);

    // ✅ Mensagem amigável quando não há períodos
    if (pas.length === 0) {
      throw new NotFoundException(
        'Não encontramos períodos para este CNPJ e ano. Verifique os dados e tente novamente.',
      );
    }

    // Para cada PA, consulta 14 para obter o numeroDeclaracao
    const items: PeriodoItem[] = [];
    for (const pa of pas) {
      const dados14 = JSON.stringify({ periodoApuracao: pa });
      const ret14 = await this.consulta.consultar(
        { access, jwt },
        {
          cnpjContratante: contratante,
          cnpjContribuinte: dto.cnpjContribuinte,
          idServico: 'CONSULTIMADECREC14',
          dadosString: dados14,
        },
      );
      const d14 = (ret14.dados ?? {}) as { numeroDeclaracao?: string };
      items.push({ pa, numeroDeclaracao: d14.numeroDeclaracao ?? null });
      await new Promise((r) => setTimeout(r, 150));
    }

    return {
      ano: dto.ano,
      cnpjContribuinte: dto.cnpjContribuinte,
      periodos: items,
    };
  }

  async baixarArquivos(dto: BaixarArquivosDto) {
    const contratante = this.resolveContratante(dto.cnpjContratante);
    const access = await this.auth.getAccessToken();
    const jwt = await this.auth.getJwt(contratante);

    let numero = dto.numeroDeclaracao;

    if (!numero && dto.pa) {
      // 14: obter numeroDeclaracao a partir do PA
      const dados14 = JSON.stringify({ periodoApuracao: dto.pa });
      const ret14 = await this.consulta.consultar(
        { access, jwt },
        {
          cnpjContratante: contratante,
          cnpjContribuinte: dto.cnpjContribuinte,
          idServico: 'CONSULTIMADECREC14',
          dadosString: dados14,
        },
      );
      numero =
        ((ret14.dados ?? {}) as { numeroDeclaracao?: string })
          .numeroDeclaracao ?? undefined;
    }

    if (!numero) {
      throw new NotFoundException(
        'Não há declaração para o período/pa informado para este CNPJ.',
      );
    }

    // 15: baixar declaração e recibo
    const dados15 = JSON.stringify({ numeroDeclaracao: numero });
    const ret15 = await this.consulta.consultar(
      { access, jwt },
      {
        cnpjContratante: contratante,
        cnpjContribuinte: dto.cnpjContribuinte,
        idServico: 'CONSDECREC15',
        dadosString: dados15,
      },
    );

    const d15 = (ret15.dados ?? {}) as {
      declaracao?: { nomeArquivo?: string; pdf?: string; conteudo?: string };
      recibo?: { nomeArquivo?: string; pdf?: string; conteudo?: string };
    };

    const declaracao = d15.declaracao
      ? {
          nomeArquivo: d15.declaracao.nomeArquivo ?? 'declaracao.pdf',
          conteudoBase64: d15.declaracao.pdf ?? d15.declaracao.conteudo ?? '',
        }
      : null;

    const recibo = d15.recibo
      ? {
          nomeArquivo: d15.recibo.nomeArquivo ?? 'recibo.pdf',
          conteudoBase64: d15.recibo.pdf ?? d15.recibo.conteudo ?? '',
        }
      : null;

    return { numeroDeclaracao: numero, declaracao, recibo };
  }
}
