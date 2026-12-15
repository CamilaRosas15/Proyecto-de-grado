import {BadRequestException,ConflictException,Injectable,InternalServerErrorException,} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CuentasService } from '../users/cuentas.service';

export class CreateRegistroDto {
  conductor_id!: string;
  sentido!: 'RECOJO' | 'SALIDA';
  fecha!: string;
  hora_inicio!: string;
  hora_fin!: string;
  placa?: string;
  numero_movil?: string;
  observaciones?: string;
  firma!: string;
}

const MAXIMO_FIRMA = 90000;
const MAXIMO_HISTORIAL = 50;
const CODIGO_REPETIDO = '23505';
const UN_DIA = 24 * 60 * 60 * 1000;

@Injectable()
export class RegistrosService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly cuentasService: CuentasService,
  ) {}

  async listarConductores() {
    const { data, error } = await this.supabaseService.client
      .from('conductores')
      .select('id, usuarios!inner ( nombres, apellidos, estado )')
      .eq('activo', true)
      .eq('usuarios.estado', 'ACTIVO');

    this.verificar(error, 'No se pudieron obtener los conductores');

    return (data ?? [])
      .map((c: any) => ({ id: c.id as string, nombre: this.nombreConductor(c) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  async listar(usuarioId: string) {
    const { data, error } = await this.supabaseService.client
      .from('registros_servicio')
      .select(`
        id, sentido, fecha, hora_inicio, hora_fin, placa, numero_movil,
        area_nombre, direccion, observaciones, firma, firmado_en,
        conductores ( usuarios ( nombres, apellidos ) )
      `)
      .eq('pasajero_id', await this.buscarPasajeroId(usuarioId))
      .order('fecha', { ascending: false })
      .order('hora_inicio', { ascending: false })
      .limit(MAXIMO_HISTORIAL);

    this.verificar(error, 'No se pudieron obtener tus registros');

    return (data ?? []).map(({ conductores, ...registro }: any) => ({
      ...registro,
      hora_inicio: registro.hora_inicio.slice(0, 5),
      hora_fin: registro.hora_fin.slice(0, 5),
      conductor: this.nombreConductor(conductores),
    }));
  }

  async crear(usuarioId: string, dto: CreateRegistroDto) {
    const datos = this.leerDatos(dto);

    if (!(await this.listarConductores()).some(c => c.id === datos.conductor_id)) {
      throw new BadRequestException('El conductor no existe o su cuenta está inactiva');
    }

    const perfil = await this.cuentasService.obtenerPerfil(usuarioId);
    const direccion = 'pasajero' in perfil ? ((perfil.pasajero as any)?.direccion ?? null) : null;

    const { error } = await this.supabaseService.client.from('registros_servicio').insert({
      ...datos,
      pasajero_id: await this.buscarPasajeroId(usuarioId),
      area_nombre: perfil.area_nombre,
      direccion,
    });

    if (error?.code === CODIGO_REPETIDO) {
      throw new ConflictException('Ya registraste este servicio');
    }

    this.verificar(error, 'No se pudo guardar el registro');

    return { mensaje: 'Tu servicio quedó registrado y firmado.' };
  }

  private leerDatos(dto: CreateRegistroDto) {
    const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
    const fecha = dto.fecha?.trim();

    if (!dto.conductor_id) {
      throw new BadRequestException('Elige al conductor');
    }

    if (dto.sentido !== 'RECOJO' && dto.sentido !== 'SALIDA') {
      throw new BadRequestException('Indica si fue recojo o salida');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '') || isNaN(Date.parse(fecha))) {
      throw new BadRequestException('La fecha no es válida');
    }

    if (!hora.test(dto.hora_inicio ?? '') || !hora.test(dto.hora_fin ?? '')) {
      throw new BadRequestException('Indica la hora de inicio y la hora de fin');
    }

    if (dto.hora_inicio === dto.hora_fin) {
      throw new BadRequestException('La hora de fin debe ser distinta a la de inicio');
    }

    const cruzaMedianoche = dto.hora_fin < dto.hora_inicio;
    const termina = Date.parse(`${fecha}T${dto.hora_fin}:00-04:00`) + (cruzaMedianoche ? UN_DIA : 0);

    if (termina > Date.now()) {
      throw new BadRequestException('Ese servicio todavía no terminó. Revisa la fecha y las horas');
    }

    if (
      typeof dto.firma !== 'string' ||
      dto.firma.length > MAXIMO_FIRMA ||
      !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(dto.firma)
    ) {
      throw new BadRequestException('La firma no es válida. Bórrala y firma de nuevo');
    }

    return {
      conductor_id: dto.conductor_id,
      sentido: dto.sentido,
      fecha,
      hora_inicio: dto.hora_inicio,
      hora_fin: dto.hora_fin,
      placa: this.leerTexto(dto.placa, 15, 'La placa')?.toUpperCase() ?? null,
      numero_movil: this.leerTexto(dto.numero_movil, 10, 'El número de móvil'),
      observaciones: this.leerTexto(dto.observaciones, 300, 'La observación'),
      firma: dto.firma,
    };
  }

  private leerTexto(valor: string | undefined, maximo: number, nombre: string): string | null {
    const texto = valor?.trim() || null;

    if (texto && texto.length > maximo) {
      throw new BadRequestException(`${nombre} no puede pasar de ${maximo} caracteres`);
    }

    return texto;
  }

  private async buscarPasajeroId(usuarioId: string): Promise<string> {
    const { data, error } = await this.supabaseService.client
      .from('pasajeros')
      .select('id')
      .eq('usuario_id', usuarioId)
      .maybeSingle();

    this.verificar(error, 'No se pudieron obtener tus datos');

    if (!data) {
      throw new BadRequestException('Tu cuenta no tiene los datos completos. Avisa a la administradora');
    }

    return data.id as string;
  }

  private nombreConductor(conductor: any): string {
    const usuario = Array.isArray(conductor?.usuarios) ? conductor.usuarios[0] : conductor?.usuarios;
    return `${usuario?.nombres ?? ''} ${usuario?.apellidos ?? ''}`.trim();
  }

  private verificar(error: { message: string } | null, mensaje: string) {
    if (!error) return;
    console.error(`${mensaje}:`, error.message);
    throw new InternalServerErrorException(mensaje);
  }
}
