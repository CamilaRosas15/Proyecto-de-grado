import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment'; 

@Injectable({
  providedIn: 'root',
})
export class Auth {
  private readonly supabase: SupabaseClient;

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

  async cabeceras() {
    const { data } = await this.getSession();
    if (!data.session) {
      throw new Error('SIN_SESION');
    }
    return { Authorization: `Bearer ${data.session.access_token}` };
  }

  async actualizarPassword(password: string) {
  return await this.supabase.auth.updateUser({
    password: password
  });
  }

  async cambiarPassword(email: string, actual: string, nueva: string) {
    const { error } = await this.signIn(email, actual);
    if (error) return { error };

    return await this.actualizarPassword(nueva);
  }

  async recuperarPassword(email: string) {
  return await this.supabase.auth.resetPasswordForEmail(email, {
    redirectTo: 'http://localhost:4200/activar-cuenta'
  });
  }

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
