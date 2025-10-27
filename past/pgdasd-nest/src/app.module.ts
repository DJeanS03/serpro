// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './config/config.schema';
import { SerproModule } from './serpro/serpro.module';
import { PgdasdModule } from './pgdasd/pgdasd.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      validationSchema: envSchema,
    }),
    SerproModule,
    PgdasdModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
