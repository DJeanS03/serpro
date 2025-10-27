import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { SerproAuthService } from './serpro-auth.service';
import { SerproConsultaService } from './serpro-consulta.service';

@Module({
  imports: [ConfigModule, HttpModule],
  providers: [SerproAuthService, SerproConsultaService],
  exports: [SerproAuthService, SerproConsultaService],
})
export class SerproModule {}
