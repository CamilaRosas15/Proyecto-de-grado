import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { CuentasService } from './cuentas.service';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { SupabaseService } from '../supabase/supabase.service';
import { AuthService } from '../auth/auth.service';

@Module({
  imports: [NotificacionesModule],
  controllers: [UsersController],
  providers: [UsersService, CuentasService, SupabaseService, AuthService],
  exports: [UsersService, CuentasService],
})
export class UsersModule {}