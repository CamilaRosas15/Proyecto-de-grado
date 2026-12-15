import { enlaceDesdeCoordenadas } from '../users/users.service';
import { PuntoRecojo } from './rutas.comun';

const ZONAS: [string, number, number][] = [
  ['Warnes', -17.5102, -63.1661],
  ['Warnes, zona norte', -17.4985, -63.1598],
  ['Satélite Norte', -17.6985, -63.1627],
  ['Urb. Pentaguazú', -17.7095, -63.1538],
  ['Integración del Norte', -17.7212, -63.1702],
  ['Av. Juan Pablo II', -17.7398, -63.1856],
  ['Vallesánchez', -17.7356, -63.1205],
  ['Vallesánchez, calle 2', -17.7389, -63.1181],
  ['Av. Che Guevara', -17.7742, -63.1128],
  ['Av. Trans Continental, 8vo anillo', -17.7468, -63.1355],
  ['8vo anillo, radial 10', -17.7471, -63.2212],
  ['8vo anillo, Guapilo', -17.7621, -63.0962],
  ['Urb. Campo del Este', -17.7905, -63.1003],
  ['La Cazona', -17.8311, -63.2058],
  ['Bateón, 9no anillo', -17.8508, -63.1702],
  ['Plan 3000', -17.8247, -63.1098],
  ['Equipetrol', -17.7652, -63.1985],
  ['Urubó', -17.7548, -63.2493],
  ['Los Lotes', -17.8602, -63.1597],
  ['Pampa de la Isla', -17.7601, -63.0799],
];

export const PASAJEROS_SIMULACION: PuntoRecojo[] = ZONAS.map(([direccion, latitud, longitud], i) => ({
  pasajeroId: `simulacion-${String(i + 1).padStart(2, '0')}`,
  nombre: `Pasajero ${String(i + 1).padStart(2, '0')}`,
  direccion,
  enlaceMapa: enlaceDesdeCoordenadas(latitud, longitud),
  latitud,
  longitud,
}));
