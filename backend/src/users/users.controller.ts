import {Controller,Get,Post,Patch,Body,Param,Headers,Query,ForbiddenException,BadRequestException,ParseUUIDPipe,} from '@nestjs/common';
import { UsersService } from './users.service';
import { CuentasService, type EstadoCuenta } from './cuentas.service';
import { AuthService } from '../auth/auth.service';
import { CreateUserDto } from './dto/create-user.dto';
import { CreatePassengerDto } from './dto/create-passenger.dto';
import { CreateConductorDto } from './dto/create-conductor.dto';
import { UpdateCuentaDto } from './dto/update-cuenta.dto';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly authService: AuthService,
    private readonly cuentasService: CuentasService,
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

  @Get('perfil')
  async getPerfil(@Headers('authorization') authorization: string) {
    const usuario = await this.authService.getCurrentUser(authorization);
    return this.cuentasService.obtenerPerfil(usuario.id as string);
  }

  @Patch('perfil')
  async updatePerfil(
    @Headers('authorization') authorization: string,
    @Body() dto: UpdateCuentaDto,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);
    return this.cuentasService.actualizarMiPerfil(usuario.id as string, dto);
  }

  @Get('cuentas')
  async getCuentas(@Headers('authorization') authorization: string) {
    const administradoraId = await this.exigirAdministradora(authorization);
    const cuentas = await this.cuentasService.listar();

    return cuentas.map(cuenta => ({ ...cuenta, es_propia: cuenta.id === administradoraId }));
  }

  @Get('cuentas/:id')
  async getCuenta(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.exigirAdministradora(authorization);
    return this.cuentasService.obtener(id);
  }

  @Patch('cuentas/:id')
  async updateCuenta(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCuentaDto,
  ) {
    await this.exigirAdministradora(authorization);
    return this.cuentasService.actualizar(id, dto);
  }

  @Patch('cuentas/:id/estado')
  async updateEstadoCuenta(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('estado') estado: EstadoCuenta,
  ) {
    const administradoraId = await this.exigirAdministradora(authorization);
    return this.cuentasService.cambiarEstado(id, estado, administradoraId);
  }

  private async exigirAdministradora(authorization: string): Promise<string> {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'ADMINISTRADORA') {
      throw new ForbiddenException('No tienes permisos para administrar las cuentas');
    }

    return usuario.id as string;
  }
}
