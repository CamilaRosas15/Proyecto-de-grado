export class CreateUserDto {
  nombres!: string;
  apellidos!: string;
  email!: string;
  password?: string;
  rol_id!: string;
  area_id?: string;
  grupo?: string;
}
