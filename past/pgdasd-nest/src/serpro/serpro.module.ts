// src/serpro/serpro.module.ts
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import * as https from 'https';
import * as fs from 'fs';
import * as crypto from 'crypto'; // 👈
import { AuthService } from './auth.service';

@Module({
  imports: [
    HttpModule.registerAsync({
      useFactory: (config: ConfigService) => {
        const pfxPath = config.getOrThrow<string>('SERPRO_CERT_PFX_PATH');
        const passphrase = config.getOrThrow<string>(
          'SERPRO_CERT_PFX_PASSWORD',
        );
        const baseURL = config.getOrThrow<string>('SERPRO_BASE_URL');

        if (!fs.existsSync(pfxPath)) {
          throw new Error(`SERPRO_CERT_PFX_PATH não encontrado: ${pfxPath}`);
        }

        const agent = new https.Agent({
          pfx: fs.readFileSync(pfxPath),
          passphrase,
          minVersion: 'TLSv1.2',
          rejectUnauthorized: true,
          keepAlive: true,
          secureOptions: crypto.constants.SSL_OP_LEGACY_SERVER_CONNECT, // 👈
        });

        return { baseURL, timeout: 30000, httpsAgent: agent };
      },
      inject: [ConfigService],
    }),
  ],
  providers: [AuthService],
  exports: [AuthService, HttpModule],
})
export class SerproModule {}
