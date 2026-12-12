import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment'; 

@Injectable({
  providedIn: 'root',
})
export class Auth {
  private readonly supabase: SupabaseClient;

  /**
   * Datos del enlace del correo (bienvenida o recuperación). Se leen antes de
   * crear el cliente porque Supabase borra la dirección después de procesarla.
   */
  private readonly enlaceRecuperacion: boolean;
  private readonly errorEnlace: string | null;

  constructor() {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    this.enlaceRecuperacion = hash.get('type') === 'recovery';
    this.errorEnlace = hash.get('error_code') ?? hash.get('error');

    this.supabase = createClient(
      environment.supabaseUrl,
      environment.supabasePublishableKey
    );
  }

  async signIn(email: string, password: string) {
    return await this.supabase.auth.signInWithPassword({
      email,
      password,
    });
  }

  async signOut() {
    return await this.supabase.auth.signOut();
  }

  async getSession() {
    return await this.supabase.auth.getSession();
  }

  async actualizarPassword(password: string) {
  return await this.supabase.auth.updateUser({
    password: password
  });
  }

  async recuperarPassword(email: string) {
  return await this.supabase.auth.resetPasswordForEmail(email, {
    redirectTo: 'http://localhost:4200/activar-cuenta'
  });
  }

  /** Error del enlace del correo, por ejemplo 'otp_expired' si ya venció. */
  getErrorEnlace(): string | null {
    return this.errorEnlace;
  }

  escucharRecuperacion(callback: () => void) {
  return this.supabase.auth.onAuthStateChange((event, session) => {
    const llegoDelEnlace =
      this.enlaceRecuperacion &&
      !!session &&
      (event === 'INITIAL_SESSION' || event === 'SIGNED_IN');

    if (event === 'PASSWORD_RECOVERY' || llegoDelEnlace) {
      callback();
    }
  });
  }
}
