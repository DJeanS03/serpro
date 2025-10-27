// src/integra/integra.module.ts
import { Module } from '@nestjs/common';
import { IntegraService } from './integra.service';
import { IntegraController } from './integra.controller';

@Module({
  providers: [IntegraService],
  controllers: [IntegraController],
})
export class IntegraModule {}
