import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { PgdasdService } from './pgdasd.service';
import { ListarPeriodosDto } from './dto/listar-periodos.dto';
import { BaixarArquivosDto } from './dto/baixar-arquivos.dto';
import { DownloadArquivoDto } from './dto/download-arquivo.dto';

@Controller('pgdasd')
export class PgdasdController {
  constructor(private readonly svc: PgdasdService) {}

  @Post('periodos')
  listarPeriodos(@Body() dto: ListarPeriodosDto) {
    return this.svc.listarPeriodos(dto);
  }

  @Post('arquivos')
  baixarArquivos(@Body() dto: BaixarArquivosDto) {
    return this.svc.baixarArquivos(dto);
  }

  // Download direto (bytes)
  @Get('download')
  async download(@Query() q: DownloadArquivoDto, @Res() res: Response) {
    const { cnpjContribuinte, cnpjContratante, pa, numeroDeclaracao, tipo } = q;

    const result = await this.svc.baixarArquivos({
      cnpjContribuinte,
      cnpjContratante,
      pa,
      numeroDeclaracao,
    });

    const file = tipo === 'declaracao' ? result.declaracao : result.recibo;

    if (!file?.conteudoBase64) {
      return res.status(204).end();
    }

    const buf = Buffer.from(file.conteudoBase64, 'base64');
    const filename =
      file.nomeArquivo ??
      (tipo === 'declaracao' ? 'declaracao.pdf' : 'recibo.pdf');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(buf.length));
    return res.send(buf);
  }
}
