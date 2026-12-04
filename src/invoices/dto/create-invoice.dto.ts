import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export const MAX_INPUT_CHARS = 20000;

export class CreateInvoiceDto {
  @ApiProperty({
    description: 'Plain-text invoice content.',
    minLength: 1,
    maxLength: MAX_INPUT_CHARS,
  })
  @IsString()
  @Length(1, MAX_INPUT_CHARS)
  text!: string;
}
