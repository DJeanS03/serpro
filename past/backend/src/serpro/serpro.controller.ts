import { Body, Controller, Get, Logger, Post, Query } from '@nestjs/common';
import { SerproService } from './serpro.service';
import { ConsultarDto } from './serpro.dto';
import {
  decryptSerproPayloadWithStats,
  loadPrivateKeyWithInfo,
} from '../crypto/rsa.util';
import { parseLooseBoolean } from '../shared/utils/boolean.util';

// Estende o DTO apenas no tipo (sem mudar runtime) para incluir "decrypt" opcional.
type ConsultarDtoWithDecrypt = ConsultarDto & { decrypt?: unknown };

@Controller('serpro')
export class SerproController {
  private readonly logger = new Logger(SerproController.name);

  constructor(private readonly serproService: SerproService) {}

  /**
   * GET /serpro/token?force=true|false
   * Obtém e faz cache do access_token; se force=true, renova.
   */
  @Get('token')
  async getToken(
    @Query('force') force?: string,
  ): Promise<{ access_token: string; cached: boolean }> {
    const mustForce = parseLooseBoolean(force, false);
    const token = await this.serproService.getAccessToken(mustForce);
    // Diagnóstico leve
    this.logger.log(
      `Token solicitado (force=${mustForce}). tokenLen=${token.length}`,
    );
    return { access_token: token, cached: !mustForce };
  }

  /**
   * POST /serpro/consulta
   * Body: { tokenAutorizacao: string; cnpj: string; decrypt?: boolean | string }
   * - Consulta no SERPRO e (opcionalmente) decriptografa os campos "valor".
   * - Inclui logs detalhados de diagnóstico (fonte da chave, métricas de decrypt).
   */
  @Post('consulta')
  async consultar(
    @Body() body: ConsultarDtoWithDecrypt,
  ): Promise<{
    status: number;
    data: unknown;
    headers: Record<string, unknown>;
  }> {
    const decryptWanted = parseLooseBoolean(body.decrypt, false);

    const tokenLen =
      typeof body.tokenAutorizacao === 'string'
        ? body.tokenAutorizacao.length
        : 0;
    this.logger.log(
      `Consulta recebida: cnpj=${body.cnpj} tokenLen=${tokenLen} decrypt=${decryptWanted}`,
    );

    // Chama o serviço para consultar no SERPRO (mantém a assinatura atual do seu Service)
    const { status, data, headers } =
      await this.serproService.consultarFaturamento(
        body.tokenAutorizacao,
        body.cnpj,
      );

    if (!decryptWanted) {
      // Sem descriptografia — retorno direto
      return { status, data, headers };
    }

    // Carrega a chave com informação de origem (diagnóstico)
    const { key, info } = loadPrivateKeyWithInfo();
    this.logger.log(
      `Chave privada carregada. source=${info.source} hasPassphrase=${info.hasPassphrase}`,
    );

    // Descriptografa e coleta métricas
    const { data: decrypted, stats } = decryptSerproPayloadWithStats(data, key);

    this.logger.log(
      `Decrypt stats: totalValorFields=${stats.totalValorFields} decrypted=${stats.decryptedFields} errors=${stats.errors.length} padding=${stats.padding}`,
    );

    if (stats.errors.length > 0) {
      // Loga amostra de no máximo 3 erros para não poluir
      const sample = stats.errors.slice(0, 3).map((e) => {
        const sizeText =
          typeof e.ciphertextBytes === 'number'
            ? `${e.ciphertextBytes}B`
            : '?B';
        return `${e.path}: ${e.reason} (${sizeText})`;
      });
      this.logger.warn(`Decrypt errors (sample): ${sample.join(' | ')}`);
    }

    return { status, data: decrypted, headers };
  }
}
