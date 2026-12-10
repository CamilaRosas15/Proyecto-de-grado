import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment'; 

@Injectable({
  providedIn: 'root',
})
export class Auth {
  private readonly supabase: SupabaseClient;

  constructor() {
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

  escucharRecuperacion(callback: () => void) {
  return this.supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      callback();
    }
  });
  }
}
