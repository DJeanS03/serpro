// src/integra/integra.controller.ts
import { Controller, Get, Logger, Query } from '@nestjs/common';
import { IntegraService } from './integra.service';
import { AnoDto, CnpjDto, CompetenciaDto, TokenQueryDto } from './integra.dto';

@Controller('pgdas')
export class IntegraController {
  private readonly logger = new Logger(IntegraController.name);

  constructor(private readonly integraService: IntegraService) {}

  @Get('token')
  async token(@Query() q: TokenQueryDto) {
    const mustForce = String(q.force ?? 'false').toLowerCase() === 'true';
    const token = await this.integraService.getAccessToken(mustForce);
    this.logger.log(
      `Token Integra solicitado (force=${mustForce}). tokenLen=${token.length}`,
    );
    return { access_token: token, cached: !mustForce };
  }

  @Get('ultima')
  async consultarUltima(@Query() q: CnpjDto) {
    this.logger.log(`Consultar última declaração/recibo: cnpj=${q.cnpj}`);
    return this.integraService.consultarUltimaDeclaracaoRecibo(q.cnpj);
  }

  @Get('competencia')
  async consultarPorCompetencia(@Query() q: CompetenciaDto) {
    this.logger.log(
      `Consultar por competência: cnpj=${q.cnpj} comp=${q.ano}-${q.mes}`,
    );
    return this.integraService.consultarPorCompetencia(q.cnpj, q.ano, q.mes);
  }

  @Get('ano')
  async consultarPorAno(@Query() q: AnoDto) {
    this.logger.log(`Consultar por ano: cnpj=${q.cnpj} ano=${q.ano}`);
    return this.integraService.consultarPorAno(q.cnpj, q.ano);
  }

  // Endpoints opcionais: extrato e gerar DAS
  @Get('extrato-das')
  async extratoDas(@Query() q: CompetenciaDto) {
    this.logger.log(`Extrato DAS: cnpj=${q.cnpj} comp=${q.ano}-${q.mes}`);
    return this.integraService.consultarExtratoDas(q.cnpj, q.ano, q.mes);
  }

  @Get('gerar-das')
  async gerarDas(@Query() q: CompetenciaDto) {
    this.logger.log(`Gerar DAS: cnpj=${q.cnpj} comp=${q.ano}-${q.mes}`);
    return this.integraService.gerarDas(q.cnpj, q.ano, q.mes);
  }
}
