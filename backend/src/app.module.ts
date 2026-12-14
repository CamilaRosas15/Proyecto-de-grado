import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { SupabaseService } from './supabase/supabase.service';
import { AuthController } from './auth/auth.controller';
import { UsersModule } from './users/users.module';
import { AuthService } from './auth/auth.service';
import { ListasModule } from './listas/listas.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { RutasModule } from './rutas/rutas.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    UsersModule,
    ListasModule,
    NotificacionesModule,
    RutasModule,
  ],
  controllers: [AppController, AuthController],
  providers: [AppService,SupabaseService, AuthService],
})
export class AppModule {}
