import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.validation';
import { HealthController } from './health/health.controller';
import { SerproModule } from './serpro/serpro.module';
import { PgdasdModule } from './pgdasd/pgdasd.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    LoggerModule.forRoot({
      pinoHttp: {
        redact: [
          'req.headers.authorization',
          'req.headers.jwt_token',
          'req.headers.autenticar_procurador_token',
        ],
      },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    SerproModule,
    PgdasdModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
