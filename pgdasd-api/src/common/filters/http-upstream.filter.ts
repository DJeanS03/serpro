// src/common/filters/http-upstream.filter.ts
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { AxiosError } from 'axios';

@Catch(AxiosError)
export class HttpUpstreamFilter implements ExceptionFilter {
  catch(exception: AxiosError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    // 1) Se o upstream respondeu, preserve 1:1
    if (exception.response) {
      const status = exception.response.status ?? HttpStatus.BAD_GATEWAY;
      // pode ser objeto/array/string — devolvemos do jeito que veio
      const data = exception.response.data ?? {
        message: 'Erro retornado pelo serviço upstream.',
      };
      return res.status(status).json(data);
    }

    // 2) Erros de transporte (sem response)
    const code = (exception.code ?? '').toUpperCase();
    if (code === 'ECONNABORTED') {
      return res.status(HttpStatus.GATEWAY_TIMEOUT).json({
        message: 'Timeout ao contatar serviço upstream.',
        upstream: 'http',
      });
    }

    const networkCodes = new Set([
      'ENOTFOUND',
      'ECONNREFUSED',
      'EAI_AGAIN',
      'EHOSTUNREACH',
      'ECONNRESET',
    ]);
    if (networkCodes.has(code)) {
      return res.status(HttpStatus.BAD_GATEWAY).json({
        message: 'Falha de rede ao contatar serviço upstream.',
        upstream: 'http',
        code,
      });
    }

    // 3) Fallback
    return res.status(HttpStatus.BAD_GATEWAY).json({
      message: 'Erro ao contatar serviço upstream.',
      upstream: 'http',
      code: code || undefined,
    });
  }
}
