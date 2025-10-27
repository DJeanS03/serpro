import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
} from 'class-validator';

export class DownloadArquivoDto {
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpjContribuinte deve ter 14 dígitos' })
  cnpjContribuinte!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpjContratante deve ter 14 dígitos' })
  cnpjContratante?: string;

  @ValidateIf((o) => !o.numeroDeclaracao)
  @IsString()
  @Matches(/^\d{6}$/, { message: 'pa deve ser AAAAMM' })
  pa?: string;

  @ValidateIf((o) => !o.pa)
  @IsString()
  @Matches(/^\d{17}$/, { message: 'numeroDeclaracao deve ter 17 dígitos' })
  numeroDeclaracao?: string;

  @IsString()
  @IsIn(['declaracao', 'recibo'], {
    message: "tipo deve ser 'declaracao' ou 'recibo'",
  })
  tipo!: 'declaracao' | 'recibo';
}
