import { Module } from '@nestjs/common';
import { PgdasdController } from './pgdasd.controller';
import { PgdasdService } from './pgdasd.service';
import { SerproModule } from '../serpro/serpro.module';

@Module({
  imports: [SerproModule],
  controllers: [PgdasdController],
  providers: [PgdasdService],
})
export class PgdasdModule {}
