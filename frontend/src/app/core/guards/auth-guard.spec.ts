import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { of, throwError } from 'rxjs';

import { authGuard, RUTA_POR_ROL } from './auth-guard';
import { Auth } from '../services/auth';

/**
 * PRUEBAS UNITARIAS DEL GUARD DE RUTAS
 * Supabase (Auth), el backend (HttpClient) y el Router se simulan.
 * El guard recuerda el rol por token, por eso cada prueba usa un token distinto.
 */
describe('authGuard (unitarias)', () => {
  let auth: jasmine.SpyObj<Auth>;
  let http: jasmine.SpyObj<HttpClient>;
  let router: jasmine.SpyObj<Router>;
  let contador = 0;

  /** Token nuevo para cada prueba, así no se usa el rol guardado de otra. */
  const tokenNuevo = () => `token-${Date.now()}-${++contador}`;

  function conSesion(token: string | null) {
    auth.getSession.and.resolveTo({
      data: { session: token ? { access_token: token } : null },
      error: null,
    } as any);
  }

  function conRol(nombre: string | null) {
    http.get.and.returnValue(of({ roles: nombre ? { nombre } : null }));
  }

  /** Ejecuta el guard como si se entrara a una ruta con esos roles permitidos. */
  function entrar(rolesPermitidos?: string[]) {
    const ruta = { data: rolesPermitidos ? { roles: rolesPermitidos } : {} } as unknown as ActivatedRouteSnapshot;
    return TestBed.runInInjectionContext(() =>
      authGuard(ruta, {} as RouterStateSnapshot)
    ) as Promise<boolean | UrlTree>;
  }

  beforeEach(() => {
    auth = jasmine.createSpyObj<Auth>('Auth', ['getSession', 'signOut']);
    auth.signOut.and.resolveTo({ error: null } as any);
    http = jasmine.createSpyObj<HttpClient>('HttpClient', ['get']);
    router = jasmine.createSpyObj<Router>('Router', ['parseUrl']);
    router.parseUrl.and.callFake((url: string) => ({ url }) as unknown as UrlTree);

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: Auth, useValue: auth },
        { provide: HttpClient, useValue: http },
        { provide: Router, useValue: router },
      ],
    });
  });

  it('1. sin sesión envía al login y no llama al backend', async () => {
    conSesion(null);

    const resultado = await entrar(['ADMINISTRADORA']);

    expect(resultado).toEqual({ url: '/login' } as any);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('2. deja entrar cuando el rol coincide con el de la ruta', async () => {
    conSesion(tokenNuevo());
    conRol('ADMINISTRADORA');

    expect(await entrar(['ADMINISTRADORA'])).toBeTrue();
  });

  it('3. envía el token de la sesión al backend (/auth/me)', async () => {
    const token = tokenNuevo();
    conSesion(token);
    conRol('PLANIFICADOR');

    await entrar(['PLANIFICADOR']);

    expect(http.get).toHaveBeenCalledWith('http://localhost:3000/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
  });

  it('4. una planificadora aerolínea que entra a /admin vuelve a su panel', async () => {
    conSesion(tokenNuevo());
    conRol('RESPONSABLE_AEROLINEA');

    const resultado = await entrar(['ADMINISTRADORA']);

    expect(resultado).toEqual({ url: '/planning-aerolinea' } as any);
  });

  it('5. una administradora que entra a /planning-agapex vuelve a /admin', async () => {
    conSesion(tokenNuevo());
    conRol('ADMINISTRADORA');

    const resultado = await entrar(['PLANIFICADOR']);

    expect(resultado).toEqual({ url: '/admin' } as any);
  });

  it('6. con token vencido o inválido (401) cierra la sesión y envía al login', async () => {
    conSesion(tokenNuevo());
    http.get.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));

    const resultado = await entrar(['ADMINISTRADORA']);

    expect(auth.signOut).toHaveBeenCalled();
    expect(resultado).toEqual({ url: '/login' } as any);
  });

  it('7. con el backend apagado cierra la sesión y envía al login', async () => {
    conSesion(tokenNuevo());
    http.get.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    const resultado = await entrar(['PLANIFICADOR']);

    expect(auth.signOut).toHaveBeenCalled();
    expect(resultado).toEqual({ url: '/login' } as any);
  });

  it('8. un usuario sin rol asignado va al login', async () => {
    conSesion(tokenNuevo());
    conRol(null);

    const resultado = await entrar(['ADMINISTRADORA']);

    expect(resultado).toEqual({ url: '/login' } as any);
  });

  it('9. recuerda el rol del mismo token y no vuelve a llamar al backend', async () => {
    conSesion(tokenNuevo());
    conRol('PLANIFICADOR');

    await entrar(['PLANIFICADOR']);
    await entrar(['PLANIFICADOR']);

    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it('10. cada rol tiene su panel correcto', () => {
    expect(RUTA_POR_ROL).toEqual({
      ADMINISTRADORA: '/admin',
      RESPONSABLE_AEROLINEA: '/planning-aerolinea',
      PLANIFICADOR: '/planning-agapex',
      CONDUCTOR: '/driver',
      PASAJERO: '/passenger',
    });
  });
});
