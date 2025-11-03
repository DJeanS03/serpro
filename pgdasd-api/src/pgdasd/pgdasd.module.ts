// src/pgdasd/pgdasd.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PgdasdService } from './pgdasd.service';
import { PgdasdController } from './pgdasd.controller';
import { SerproModule } from '../serpro/serpro.module';
import { DelegacaoModule } from '../delegacao/delegacao.module';

@Module({
  imports: [ConfigModule, SerproModule, DelegacaoModule],
  controllers: [PgdasdController],
  providers: [PgdasdService],
})
export class PgdasdModule {}
