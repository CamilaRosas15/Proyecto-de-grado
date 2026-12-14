import { inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../services/auth';

export const RUTA_POR_ROL: Record<string, string> = {
  ADMINISTRADORA: '/admin',
  RESPONSABLE_AEROLINEA: '/planning-aerolinea',
  PLANIFICADOR: '/planning-agapex',
  CONDUCTOR: '/driver',
  PASAJERO: '/passenger',
};

let rolEnCache: { token: string; rol: string | null } | null = null;

export const authGuard: CanActivateFn = async route => {
  const auth = inject(Auth);
  const http = inject(HttpClient);
  const router = inject(Router);

  const { data } = await auth.getSession();
  const token = data.session?.access_token;

  if (!token) {
    return router.parseUrl('/login');
  }

  let rol: string | null;

  if (rolEnCache?.token === token) {
    rol = rolEnCache.rol;
  } else {
    try {
      const usuario = await firstValueFrom(
        http.get<{ roles: { nombre: string } | null }>('http://localhost:3000/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
        })
      );
      rol = usuario.roles?.nombre ?? null;
      rolEnCache = { token, rol };
    } catch {
      rolEnCache = null;
      await auth.signOut().catch(() => {});
      return router.parseUrl('/login');
    }
  }

  const rolesPermitidos: string[] = route.data['roles'] ?? [];

  if (rol && rolesPermitidos.includes(rol)) {
    return true;
  }

  const rutaPropia = rol ? RUTA_POR_ROL[rol] : undefined;
  return router.parseUrl(rutaPropia ?? '/login');
};
