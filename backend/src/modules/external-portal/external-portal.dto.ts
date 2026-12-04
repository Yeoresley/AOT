import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class PortalLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

export class CreatePortalUserDto {
  @IsString()
  @IsNotEmpty()
  clientId!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}
