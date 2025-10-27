// src/pgdasd/pgdasd.module.ts
import { Module } from '@nestjs/common';
import { SerproModule } from '../serpro/serpro.module';
import { PgdasdService } from './pgdasd.service';
import { PgdasdController } from './pgdasd.controller';

@Module({
  imports: [SerproModule],
  providers: [PgdasdService],
  controllers: [PgdasdController],
})
export class PgdasdModule {}
