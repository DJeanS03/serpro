// src/serpro/serpro.module.ts
import { Module } from '@nestjs/common';
import { SerproService } from './serpro.service';
import { SerproController } from './serpro.controller';

@Module({
  providers: [SerproService],
  controllers: [SerproController],
})
export class SerproModule {}
