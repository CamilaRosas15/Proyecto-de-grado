import { Module } from '@nestjs/common';
import { NotificacionesController } from './notificaciones.controller';
import { NotificacionesService } from './notificaciones.service';
import { SupabaseService } from '../supabase/supabase.service';
import { AuthService } from '../auth/auth.service';

@Module({
  controllers: [NotificacionesController],
  providers: [NotificacionesService, SupabaseService, AuthService],
  exports: [NotificacionesService],
})
export class NotificacionesModule {}
