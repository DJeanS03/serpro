// src/pgdasd/dtos.ts
import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class AnoQueryDto {
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/)
  anoCalendario!: string;

  @IsOptional()
  @IsString()
  @Length(14, 14)
  @Matches(/^\d{14}$/)
  cnpj?: string;
}

export class PeriodoParamDto {
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  periodoApuracao!: string; // AAAAMM
}

export class CnpjQueryDto {
  @IsOptional()
  @IsString()
  @Length(14, 14)
  @Matches(/^\d{14}$/)
  cnpj?: string;
}

export class NumeroParamDto {
  @IsString()
  @Length(17, 17)
  @Matches(/^\d{17}$/)
  numero!: string;
}
