// src/integra/integra.dto.ts
import { IsNotEmpty, IsString, Matches, IsOptional } from 'class-validator';

export class CnpjDto {
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpj deve ter 14 dígitos numéricos' })
  cnpj!: string;
}

export class CompetenciaDto extends CnpjDto {
  @IsString()
  @Matches(/^\d{4}$/, { message: 'ano deve ter 4 dígitos' })
  ano!: string;

  @IsString()
  @Matches(/^(0[1-9]|1[0-2])$/, { message: 'mes deve estar entre 01 e 12' })
  mes!: string;
}

export class AnoDto extends CnpjDto {
  @IsString()
  @Matches(/^\d{4}$/, { message: 'ano deve ter 4 dígitos' })
  ano!: string;
}

export class TokenQueryDto {
  /** se "true", força renovação do token */
  @IsOptional()
  @IsString()
  force?: string;
}
