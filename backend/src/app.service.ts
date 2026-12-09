
import { Injectable, OnModuleInit } from '@nestjs/common';
import { SupabaseService } from './supabase/supabase.service';

@Injectable()
export class AppService implements OnModuleInit {
  constructor(private readonly supabaseService: SupabaseService) {}

  getHello(): string {
    return 'Hello World!';
  }

  async onModuleInit(): Promise<void> {
    const { data, error } = await this.supabaseService.client
      .from('roles')
      .select('nombre')
      .order('nombre');

    if (error) {
      console.error('Error al consultar Supabase:', error.message);
      return;
    }

    console.log('Conexión con Supabase correcta.');
    console.log('Roles encontrados:', data);
  }
}
