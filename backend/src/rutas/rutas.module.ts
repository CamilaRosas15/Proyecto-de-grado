import { Module } from '@nestjs/common';
import { RutasController } from './rutas.controller';
import { RutasService } from './rutas.service';
import { ESTRATEGIAS_RUTA } from './estrategia-ruta';
import { BarridoPorDireccion } from './estrategias/barrido-por-direccion';
import { VecinoMasCercano } from './estrategias/vecino-mas-cercano';
import { ListasModule } from '../listas/listas.module';
import { SupabaseService } from '../supabase/supabase.service';
import { AuthService } from '../auth/auth.service';

@Module({
  imports: [ListasModule],
  controllers: [RutasController],
  providers: [
    RutasService,
    BarridoPorDireccion,
    VecinoMasCercano,
    {
      provide: ESTRATEGIAS_RUTA,
      useFactory: (barrido: BarridoPorDireccion, vecino: VecinoMasCercano) => [barrido, vecino],
      inject: [BarridoPorDireccion, VecinoMasCercano],
    },
    SupabaseService,
    AuthService,
  ],
})
export class RutasModule {}
