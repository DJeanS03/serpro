import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class ConsultarDto {
  @IsString()
  @IsNotEmpty()
  tokenAutorizacao!: string;

  @IsString()
  @Matches(/^\d{14}$/, { message: 'cnpj deve ter 14 dígitos numéricos' })
  cnpj!: string;

  /** se true, retornamos payload com campos "valor" já descriptografados */
  decrypt?: 'true' | 'false';
}
