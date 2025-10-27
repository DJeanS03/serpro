import { IsOptional, IsString, Matches } from 'class-validator';

export class ListarPeriodosDto {
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpjContribuinte deve ter 14 dígitos' })
  cnpjContribuinte!: string;

  @IsString()
  @Matches(/^\d{4}$/, { message: 'ano deve ser AAAA' })
  ano!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpjContratante deve ter 14 dígitos' })
  cnpjContratante?: string;
}
