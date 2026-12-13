import { Component, Input, Output, EventEmitter, OnInit, ChangeDetectorRef, ElementRef, HostListener, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-ag-ui',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './ag-ui.html',
  styleUrl: './ag-ui.scss'
})
export class AgUi implements OnInit{
  @Input() profileName = '';
  @Input() userName = '';
  @Input() mainLabel = '';
  @Input() mainIcon = '';
  @Input() userInitials = '';
  @Input() desktopNavItems: { label: string; icon: string; route: string;}[] = [];
  @Output() desktopNavClick = new EventEmitter<string>();

  onDesktopNavClick(route: string) {
    this.desktopNavClick.emit(route);
  }

  @Input() layout: 'desktop' | 'mobile' = 'desktop';

  @Input() mobileTheme: 'driver' | 'passenger' = 'driver';
  @Input() mobileTitle = '';

  @Input() mobileNavItems: { label: string; icon: string; route: string; }[] = [];

  @Input() mobileAvatarIcon = 'person';
  @Input() mobileBellRoute = '';
  @Input() mobileNotificaciones = 0;

  nombreAutenticado = '';
  nombresAutenticado = '';
  inicialesAutenticado = '';

  readonly menuAbierto = signal(false);
  readonly cerrandoSesion = signal(false);

  constructor(
    private readonly auth: Auth,
    private readonly http: HttpClient,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
    private readonly elemento: ElementRef<HTMLElement>
  ) {}

  alternarMenu(): void {
    this.menuAbierto.update(abierto => !abierto);
  }

  @HostListener('document:click', ['$event'])
  alHacerClicFuera(evento: MouseEvent): void {
    const menu = this.elemento.nativeElement.querySelector('.ag-user-menu');
    if (this.menuAbierto() && menu && !menu.contains(evento.target as Node)) {
      this.menuAbierto.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    this.menuAbierto.set(false);
  }

  async cerrarSesion(): Promise<void> {
    if (this.cerrandoSesion()) return;

    this.cerrandoSesion.set(true);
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
}
