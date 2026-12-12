import {Component,ChangeDetectorRef,OnInit,OnDestroy} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-activar-cuenta',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './activar-cuenta.html',
  styleUrl: './activar-cuenta.scss'
})
export class ActivarCuenta implements OnInit, OnDestroy {

  password = '';
  confirmarPassword = '';
  mensaje = '';
  cargando = false;
  sesionValida = false;

  private suscripcionAuth?: {
    unsubscribe: () => void
  };

  constructor(
    private readonly auth: Auth,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.sesionValida = false;

    const errorEnlace = this.auth.getErrorEnlace();

    this.mensaje = errorEnlace === 'otp_expired'
      ? 'El enlace ya venció o ya fue usado. Pide uno nuevo con "¿Olvidaste tu contraseña?" en el inicio de sesión.'
      : errorEnlace
        ? 'El enlace no es válido. Pide uno nuevo con "¿Olvidaste tu contraseña?" en el inicio de sesión.'
        : 'Abre el enlace enviado a tu correo para establecer tu contraseña.';

    const { data } = this.auth.escucharRecuperacion(() => {
      this.sesionValida = true;
      this.mensaje = '';
      this.cdr.markForCheck();
    });

    this.suscripcionAuth = data.subscription;
    this.cdr.markForCheck();
  }

  async guardarPassword(): Promise<void> {

    if (this.cargando || !this.sesionValida) {
      return;
    }

    if (this.password.length < 8) {
      this.mensaje =
        'La contraseña debe tener al menos 8 caracteres.';
      return;
    }

    if (this.password !== this.confirmarPassword) {
      this.mensaje =
        'Las contraseñas no coinciden.';
      return;
    }

    this.cargando = true;
    this.mensaje = 'Guardando contraseña...';
    this.cdr.markForCheck();

    try {
      const { error } =
        await this.auth.actualizarPassword(this.password);

      if (error) {
        this.mensaje =
          'No se pudo establecer la contraseña: ' +
          error.message;
        return;
      }

      await this.auth.signOut();

      await this.router.navigateByUrl('/login');

    } catch {
      this.mensaje =
        'Ocurrió un error al establecer la contraseña.';

    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.suscripcionAuth?.unsubscribe();
  }
}
