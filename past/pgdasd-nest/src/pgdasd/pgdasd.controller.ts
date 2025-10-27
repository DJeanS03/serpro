// src/pgdasd/pgdasd.controller.ts
import {
  Controller,
  Get,
  Query,
  Param,
  Res,
  BadRequestException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { PgdasdService } from './pgdasd.service';
import {
  AnoQueryDto,
  CnpjQueryDto,
  NumeroParamDto,
  PeriodoParamDto,
} from './dtos';

@Controller('pgdasd')
export class PgdasdController {
  constructor(
    private readonly svc: PgdasdService,
    private readonly config: ConfigService,
  ) {}

  private cnpjOrDefault(q?: string) {
    return q && q.trim().length ? q : this.config.get<string>('DEFAULT_CNPJ')!;
  }

  // 2.2 Listar declarações por ano
  @Get('declaracoes')
  async listar(@Query() query: AnoQueryDto) {
    const cnpj = this.cnpjOrDefault(query.cnpj);
    return this.svc.listarPorAno(cnpj, query.anoCalendario);
  }

  // 2.3 Última declaração do período
  @Get('periodos/:periodoApuracao/ultima')
  async ultima(@Param() params: PeriodoParamDto, @Query() query: CnpjQueryDto) {
    const cnpj = this.cnpjOrDefault(query.cnpj);
    return this.svc.ultimaDoPeriodo(cnpj, params.periodoApuracao);
  }

  // 2.4A Recibo.pdf
  @Get('declaracoes/:numero/recibo.pdf')
  async recibo(
    @Param() params: NumeroParamDto,
    @Query() query: CnpjQueryDto,
    @Res() res: Response,
  ) {
    const cnpj = this.cnpjOrDefault(query.cnpj);
    const data = await this.svc.obterPdfs(cnpj, params.numero);
    if (!data?.recibo?.pdf) {
      throw new BadRequestException({
        mensagem: 'Recibo não disponível para este número de declaração.',
        mensagens: data?.mensagens ?? [],
      });
    }
    const nome =
      data.recibo.nomeArquivo || `recibo-pgdasd-${params.numero}.pdf`;
    const buf = Buffer.from(data.recibo.pdf, 'base64');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nome}"`);
    return res.send(buf);
  }

  // 2.4A Declaracao.pdf
  @Get('declaracoes/:numero/declaracao.pdf')
  async declaracao(
    @Param() params: NumeroParamDto,
    @Query() query: CnpjQueryDto,
    @Res() res: Response,
  ) {
    const cnpj = this.cnpjOrDefault(query.cnpj);
    const data = await this.svc.obterPdfs(cnpj, params.numero);
    if (!data?.declaracao?.pdf) {
      throw new BadRequestException({
        mensagem: 'Declaração não disponível para este número de declaração.',
        mensagens: data?.mensagens ?? [],
      });
    }
    const nome =
      data.declaracao.nomeArquivo || `declaracao-pgdasd-${params.numero}.pdf`;
    const buf = Buffer.from(data.declaracao.pdf, 'base64');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nome}"`);
    return res.send(buf);
  }
}
