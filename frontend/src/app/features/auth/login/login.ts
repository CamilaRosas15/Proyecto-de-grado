import { Component, ChangeDetectorRef } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../../core/services/auth';

type TipoMensaje = 'info' | 'error' | 'exito';

interface CurrentUser {
  id: string;
  nombres: string;
  apellidos: string;
  email: string;
  estado: string;
  roles: {
    nombre: string;
  } | null;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})

export class Login {
  email = '';
  password = '';
  recordarSesion = false;
  mostrarPassword = false;
  mensaje = '';
  tipoMensaje: TipoMensaje = 'info';
  intentoEnviar = false;
  cargando = false;

  constructor(
    private readonly auth: Auth,
    private readonly http: HttpClient,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {}

  cambiarVisibilidad(): void {
    this.mostrarPassword = !this.mostrarPassword;
  }
  
async iniciarSesion(form: NgForm, formulario?: HTMLFormElement) {
  if (this.cargando) return;

  if (formulario) {
    this.leerCamposAutocompletados(form, formulario);
  }

  this.intentoEnviar = true;

  if (form.invalid) {
    this.mostrarMensaje('error', 'Revisa los campos marcados.');
    return;
  }

  this.cargando = true;
  this.mostrarMensaje('info', 'Verificando credenciales...');

  try {
    const { data, error } = await this.auth.signIn(
      this.email.trim(),
      this.password
    );

    if (error || !data.session) {
      console.log('Error de Supabase:', error?.message);
      this.mostrarMensaje('error', this.mensajeErrorSupabase(error));
      return;
    }

    const usuario = await firstValueFrom(
      this.http.get<CurrentUser>(
        'http://localhost:3000/auth/me',
        {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`
          }
        }
      )
    );

    if (usuario.roles?.nombre === 'ADMINISTRADORA') {
      await this.router.navigateByUrl('/admin');

    } else if (usuario.roles?.nombre === 'RESPONSABLE_AEROLINEA') {
      await this.router.navigateByUrl('/planning-aerolinea');

    } else if (usuario.roles?.nombre === 'PLANIFICADOR') {
      await this.router.navigateByUrl('/planning-agapex');

    } else if (usuario.roles?.nombre === 'CONDUCTOR') {
      await this.router.navigateByUrl('/driver');

    } else if (usuario.roles?.nombre === 'PASAJERO') {
      await this.router.navigateByUrl('/passenger');

    } else {
      await this.auth.signOut();
      this.mostrarMensaje('error', 'Tu perfil todavía no está habilitado.');
    }

    } catch (error) {
      await this.auth.signOut().catch(() => {});
      this.mostrarMensaje('error', this.mensajeErrorBackend(error));

    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }

  private leerCamposAutocompletados(form: NgForm, formulario: HTMLFormElement): void {
    for (const nombre of ['email', 'password']) {
      const campo = formulario.querySelector<HTMLInputElement>(`[name="${nombre}"]`);
      const control = form.controls[nombre];

      if (campo && control && campo.value !== control.value) {
        control.setValue(campo.value);
      }
    }
  }

  private mostrarMensaje(tipo: TipoMensaje, texto: string): void {
    this.tipoMensaje = tipo;
    this.mensaje = texto;
    this.cdr.markForCheck();
  }

  private mensajeErrorSupabase(
    error: { code?: string; message?: string; status?: number } | null
  ): string {
    const codigo = error?.code ?? '';
    const texto = (error?.message ?? '').toLowerCase();

    if (codigo === 'invalid_credentials' || texto.includes('invalid login credentials')) {
      return 'Correo o contraseña incorrectos.';
    }
    if (codigo === 'email_not_confirmed' || texto.includes('email not confirmed')) {
      return 'Tu correo aún no está confirmado. Revisa tu bandeja de entrada.';
    }
    if (error?.status === 429 || codigo === 'over_request_rate_limit') {
      return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    }
    if (texto.includes('fetch') || texto.includes('network')) {
      return 'No se pudo conectar con el servicio de autenticación. Revisa tu conexión.';
    }
    return 'No se pudo iniciar sesión. Inténtalo nuevamente.';
  }

  private mensajeErrorBackend(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return 'No se pudo conectar con el servidor de AGAPEX. Verifica que el backend esté encendido.';
      }
      const mensaje = error.error?.message;
      if (typeof mensaje === 'string' && mensaje) {
        return mensaje;
      }
    }
    return 'No se pudo completar el inicio de sesión.';
  }

  async recuperarPassword(): Promise<void> {
    if (this.cargando) return;

    const email = this.email.trim().toLowerCase();

    if (!email) {
      this.mostrarMensaje('error', 'Primero escribe tu correo electrónico para recuperar tu contraseña.');
      return;
    }

    this.cargando = true;
    this.mostrarMensaje('info', 'Enviando correo de recuperación...');

    try {
      const { error } = await this.auth.recuperarPassword(email);

      if (error) {
        this.mostrarMensaje('error', 'No se pudo enviar el correo: ' + error.message);
        return;
      }

      this.mostrarMensaje('exito', 'Si el correo está registrado, recibirás un enlace para establecer tu contraseña.');

    } catch {
      this.mostrarMensaje('error', 'Ocurrió un error al enviar el correo.');

    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }

  crearCuenta(): void {
    this.mensaje =
      'El registro de usuarios se implementará en la siguiente etapa.';
  }
}
