import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SerproModule } from './serpro/serpro.module';
import { IntegraModule } from './integra/integra.module';

@Module({
  imports: [SerproModule, IntegraModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
