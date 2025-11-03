import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DelegacaoService } from './delegacao.service';

@Module({
  imports: [ConfigModule],
  providers: [DelegacaoService],
  exports: [DelegacaoService],
})
export class DelegacaoModule {}
