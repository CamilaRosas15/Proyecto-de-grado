
import { Component, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../../core/services/auth';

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
  
async iniciarSesion() {
  if (this.cargando) return;

  this.cargando = true;
  this.mensaje = 'Verificando credenciales...';
  this.cdr.markForCheck();

  try {
    const { data, error } = await this.auth.signIn(
      this.email.trim(),
      this.password
    );

    if (error || !data.session) {
      console.log('Error de Supabase:', error?.message);
      this.mensaje = 'No se pudo iniciar sesión.';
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
    } else {
      await this.auth.signOut();
      this.mensaje = 'Tu perfil todavía no está habilitado.';
    }

    } catch {
      await this.auth.signOut().catch(() => {});
      this.mensaje = 'No se pudo completar el inicio de sesión.';

    } finally {
      this.cargando = false;
      this.cdr.markForCheck();
    }
  }


  recuperarPassword(): void {
    this.mensaje =
      'La recuperación de contraseña se implementará con Supabase Auth.';
  }

  crearCuenta(): void {
    this.mensaje =
      'El registro de usuarios se implementará en la siguiente etapa.';
  }
}
