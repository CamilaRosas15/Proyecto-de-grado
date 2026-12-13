import {Controller,Get,Post,Body,Headers,Query,ForbiddenException,BadRequestException,} from '@nestjs/common';
import { UsersService } from './users.service';
import { AuthService } from '../auth/auth.service';
import { CreateUserDto } from './dto/create-user.dto';
import { CreatePassengerDto } from './dto/create-passenger.dto';
import { CreateConductorDto } from './dto/create-conductor.dto';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
  ) {}

  @Post('pasajeros')
  async createPassenger(
    @Headers('authorization') authorization: string,
    @Body() createPassengerDto: CreatePassengerDto,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'ADMINISTRADORA') {
      throw new ForbiddenException(
        'No tienes permisos para registrar pasajeros',
      );
    }

    return this.usersService.createPassenger(createPassengerDto);
  }

  @Post('conductores')
  async createConductor(
    @Headers('authorization') authorization: string,
    @Body() createConductorDto: CreateConductorDto,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'ADMINISTRADORA') {
      throw new ForbiddenException(
        'No tienes permisos para registrar conductores',
      );
    }

    return this.usersService.createConductor(createConductorDto);
  }

  @Post()
  async createUser(
    @Headers('authorization') authorization: string,
    @Body() createUserDto: CreateUserDto,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'ADMINISTRADORA') {
      throw new ForbiddenException(
        'No tienes permisos para crear usuarios',
      );
    }

    return this.usersService.createUser(createUserDto);
  }

  @Get('areas')
  async getAreas(
    @Headers('authorization') authorization: string,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'ADMINISTRADORA' && rol !== 'RESPONSABLE_AEROLINEA') {
      throw new ForbiddenException(
        'No tienes permisos para consultar las áreas',
      );
    }

    return this.usersService.getAreas();
  }

  @Get('grupos')
  async getGrupos(
    @Headers('authorization') authorization: string,
    @Query('areaId') areaId?: string,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'RESPONSABLE_AEROLINEA') {
      throw new ForbiddenException(
        'No tienes permisos para consultar los grupos',
      );
    }

    if (!areaId?.trim()) {
      throw new BadRequestException('El área es obligatoria');
    }

    return this.usersService.getGruposPorArea(areaId.trim());
  }

  @Get('pasajeros')
  async getPasajeros(
    @Headers('authorization') authorization: string,
    @Query('areaId') areaId?: string,
    @Query('grupo') grupo?: string,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'RESPONSABLE_AEROLINEA') {
      throw new ForbiddenException(
        'No tienes permisos para consultar estos pasajeros',
      );
    }

    if (!areaId?.trim() || !grupo?.trim()) {
      throw new BadRequestException('El área y el grupo son obligatorios');
    }

    return this.usersService.getPasajerosPorAreaYGrupo(
      areaId.trim(),
      grupo.trim().toUpperCase(),
    );
  }

  @Get('roles')
  async getRoles(
    @Headers('authorization') authorization: string,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);
    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;
    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'ADMINISTRADORA') {
      throw new ForbiddenException(
        'No tienes permisos para consultar los roles',
      );
    }

    return this.usersService.getRoles();
  }

  @Get('pasajeros/mi-grupo')
  async getPasajerosMiGrupo(
    @Headers('authorization') authorization: string,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'RESPONSABLE_AEROLINEA') {
      throw new ForbiddenException(
        'No tienes permisos para consultar estos pasajeros',
      );
    }

    if (!usuario.area_id || !usuario.grupo) {
      throw new ForbiddenException(
        'No tienes un área o grupo asignado',
      );
    }

    return this.usersService.getPasajerosPorAreaYGrupo(
      usuario.area_id,
      usuario.grupo,
    );
  }
}
