
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';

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

  cambiarVisibilidad(): void {
    this.mostrarPassword = !this.mostrarPassword;
  }

  iniciarSesion(): void {
    this.mensaje =
      'El diseño está listo. Próximamente conectaremos Supabase Auth.';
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
