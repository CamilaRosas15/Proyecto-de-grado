import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, ChangeDetectorRef, ElementRef, HostListener, signal, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../../core/services/auth';
import { Notificaciones } from '../../../core/services/notificaciones';
import { AgNotificaciones } from '../ag-notificaciones/ag-notificaciones';
import { MiPerfil } from '../../../features/perfil/mi-perfil/mi-perfil';

@Component({
  selector: 'app-ag-ui',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, AgNotificaciones, MiPerfil],
  templateUrl: './ag-ui.html',
  styleUrl: './ag-ui.scss'
})
export class AgUi implements OnInit, OnDestroy {
  @Input() profileName = '';
  @Input() userName = '';
  @Input() mainLabel = '';
  @Input() mainIcon = '';
  @Input() userInitials = '';
  @Input() desktopNavItems: { label: string; icon: string; route: string;}[] = [];
  @Output() desktopNavClick = new EventEmitter<string>();

  onDesktopNavClick(route: string) {
    this.perfilAbierto.set(false);
    this.desktopNavClick.emit(route);
  }

  @Input() layout: 'desktop' | 'mobile' = 'desktop';

  @Input() mobileTheme: 'driver' | 'passenger' = 'driver';
  @Input() mobileTitle = '';

  @Input() mobileNavItems: { label: string; icon: string; route: string; }[] = [];

  @Input() mobileAvatarIcon = 'person';
  @Input() mobileBellRoute = '';

  nombreAutenticado = '';
  nombresAutenticado = '';
  inicialesAutenticado = '';

  readonly menuAbierto = signal(false);
  readonly notificacionesAbiertas = signal(false);
  readonly perfilAbierto = signal(false);
  readonly cerrandoSesion = signal(false);

  readonly notificaciones = inject(Notificaciones);

  constructor(
    private readonly auth: Auth,
    private readonly http: HttpClient,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
    private readonly elemento: ElementRef<HTMLElement>
  ) {}

  alternarMenu(): void {
    this.notificacionesAbiertas.set(false);
    this.menuAbierto.update(abierto => !abierto);
  }

  abrirPerfil(): void {
    this.menuAbierto.set(false);
    this.perfilAbierto.set(true);
  }

  alAbrirNotificacion(): void {
    this.notificacionesAbiertas.set(false);
    this.perfilAbierto.set(false);
  }

  alternarNotificaciones(): void {
    this.menuAbierto.set(false);
    this.notificacionesAbiertas.update(abierto => !abierto);
  }

  @HostListener('document:click', ['$event'])
  alHacerClicFuera(evento: MouseEvent): void {
    const objetivo = evento.target as Node;
    const host = this.elemento.nativeElement;

    if (this.menuAbierto() && !host.querySelector('.ag-user-menu')?.contains(objetivo)) {
      this.menuAbierto.set(false);
    }
    if (this.notificacionesAbiertas() && !host.querySelector('.ag-bell')?.contains(objetivo)) {
      this.notificacionesAbiertas.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    this.menuAbierto.set(false);
    this.notificacionesAbiertas.set(false);
  }

  async cerrarSesion(): Promise<void> {
    if (this.cerrandoSesion()) return;

    this.cerrandoSesion.set(true);
    this.notificaciones.reiniciar();
    try {
      await this.auth.signOut();
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    } finally {
      this.menuAbierto.set(false);
      this.cerrandoSesion.set(false);
      await this.router.navigateByUrl('/login');
    }
  }

  async ngOnInit() {
    try {
      const { data, error } = await this.auth.getSession();

      if (error || !data.session) {
        return;
      }

      this.notificaciones.iniciarSondeo();

      const usuario = await firstValueFrom(
        this.http.get<{
          nombres: string;
          apellidos: string;
        }>('http://localhost:3000/auth/me', {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`
          }
        })
      );

      this.nombresAutenticado = usuario.nombres.trim();

      this.nombreAutenticado =
        `${usuario.nombres} ${usuario.apellidos}`.trim();

      this.inicialesAutenticado =
        `${usuario.nombres.charAt(0)}${usuario.apellidos.charAt(0)}`
          .toUpperCase();

    } catch (error) {
      console.error('Error al obtener el usuario autenticado:', error);
    } finally {
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.notificaciones.detenerSondeo();
  }
}
