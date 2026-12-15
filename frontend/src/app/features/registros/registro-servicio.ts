import { Component, ElementRef, Input, OnChanges, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Cuentas, Perfil } from '../../core/services/cuentas';
import { ListasTransporte, fechaIso, formatearFecha } from '../../core/services/listas-transporte';
import { Modal } from '../../core/services/modal';
import { Registro, Registros, SentidoRegistro } from '../../core/services/registros';

export type ModoRegistro = 'formulario' | 'historial';

const TRAZO_MINIMO = 60;

@Component({
  selector: 'app-registro-servicio',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet],
  templateUrl: './registro-servicio.html',
  styleUrl: './registro-servicio.scss',
})
export class RegistroServicio implements OnChanges {
  private readonly registros = inject(Registros);
  private readonly cuentas = inject(Cuentas);
  private readonly modal = inject(Modal);
  private readonly router = inject(Router);
  private readonly lienzo = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');

  @Input() modo: ModoRegistro | null = null;

  readonly cargando = signal(false);
  readonly error = signal('');
  readonly guardando = signal(false);
  readonly historial = signal<Registro[]>([]);
  readonly conductores = signal<{ id: string; nombre: string }[]>([]);
  readonly perfil = signal<Perfil | null>(null);

  readonly hoy = fechaIso();
  readonly sentido = signal<SentidoRegistro>('RECOJO');
  readonly fecha = signal(this.hoy);
  readonly horaInicio = signal('');
  readonly horaFin = signal('');
  readonly conductorId = signal('');
  readonly placa = signal('');
  readonly numeroMovil = signal('');
  readonly observaciones = signal('');
  readonly trazo = signal(0);

  readonly formatearFecha = formatearFecha;

  private ultimoPunto: { x: number; y: number } | null = null;

  ngOnChanges(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.error.set('');
    if (!this.modo) return;

    this.cargando.set(true);
    this.trazo.set(0);
    try {
      if (this.modo === 'historial') {
        this.historial.set(await this.registros.listar());
      } else {
        const [perfil, conductores] = await Promise.all([this.cuentas.miPerfil(), this.registros.conductores()]);
        this.perfil.set(perfil);
        this.conductores.set(conductores);
      }
    } catch (error) {
      this.error.set(ListasTransporte.mensajeError(error, 'No se pudieron cargar los datos.'));
    } finally {
      this.cargando.set(false);
    }
  }

  empezarTrazo(evento: PointerEvent): void {
    this.lienzo()?.nativeElement.setPointerCapture(evento.pointerId);
    this.ultimoPunto = this.leerPunto(evento);
  }

  seguirTrazo(evento: PointerEvent): void {
    const contexto = this.lienzo()?.nativeElement.getContext('2d');
    const anterior = this.ultimoPunto;
    if (!contexto || !anterior) return;

    const punto = this.leerPunto(evento);
    contexto.lineWidth = 3;
    contexto.lineCap = 'round';
    contexto.strokeStyle = '#142044';
    contexto.beginPath();
    contexto.moveTo(anterior.x, anterior.y);
    contexto.lineTo(punto.x, punto.y);
    contexto.stroke();

    this.trazo.update(largo => largo + Math.hypot(punto.x - anterior.x, punto.y - anterior.y));
    this.ultimoPunto = punto;
  }

  terminarTrazo(): void {
    this.ultimoPunto = null;
  }

  borrarFirma(): void {
    const lienzo = this.lienzo()?.nativeElement;
    lienzo?.getContext('2d')?.clearRect(0, 0, lienzo.width, lienzo.height);
    this.trazo.set(0);
  }

  async guardar(): Promise<void> {
    if (this.guardando()) return;

    const falta = this.buscarFaltante();
    if (falta) {
      this.modal.error(falta, 'Falta un dato');
      return;
    }

    this.guardando.set(true);
    try {
      const { mensaje } = await this.registros.crear({
        sentido: this.sentido(),
        fecha: this.fecha(),
        hora_inicio: this.horaInicio(),
        hora_fin: this.horaFin(),
        conductor_id: this.conductorId(),
        placa: this.placa(),
        numero_movil: this.numeroMovil(),
        observaciones: this.observaciones(),
        firma: this.lienzo()!.nativeElement.toDataURL('image/png'),
      });
      this.modal.exito(mensaje, 'Servicio registrado');
      this.horaInicio.set('');
      this.horaFin.set('');
      this.observaciones.set('');
      await this.router.navigateByUrl('/passenger/servicios');
    } catch (error) {
      this.modal.error(ListasTransporte.mensajeError(error, 'No se pudo guardar el registro.'));
    } finally {
      this.guardando.set(false);
    }
  }

  private buscarFaltante(): string | null {
    if (!this.fecha() || this.fecha() > this.hoy) return 'Indica una fecha de hoy o anterior.';
    if (!this.horaInicio() || !this.horaFin()) return 'Indica la hora de inicio y la hora de fin.';
    if (!this.conductorId()) return 'Elige al conductor que te llevó.';
    if (this.trazo() < TRAZO_MINIMO) return 'Firma dentro del recuadro.';
    return null;
  }

  private leerPunto(evento: PointerEvent) {
    const lienzo = this.lienzo()!.nativeElement;
    const marco = lienzo.getBoundingClientRect();
    return {
      x: ((evento.clientX - marco.left) * lienzo.width) / marco.width,
      y: ((evento.clientY - marco.top) * lienzo.height) / marco.height,
    };
  }
}
