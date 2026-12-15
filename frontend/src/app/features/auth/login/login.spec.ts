import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { Login } from './login';
import { Auth } from '../../../core/services/auth';

describe('Login (unitarias)', () => {
  let component: Login;
  let auth: jasmine.SpyObj<Auth>;
  let http: jasmine.SpyObj<HttpClient>;
  let router: jasmine.SpyObj<Router>;

  const formValido = { invalid: false } as NgForm;
  const formInvalido = { invalid: true } as NgForm;

  const sesionOk = {
    data: { session: { access_token: 'token-prueba' }, user: {} },
    error: null,
  } as any;

  const errorSupabase = (error: object) =>
    ({ data: { session: null, user: null }, error }) as any;

  const usuarioConRol = (nombre: string | null) => ({
    id: '1',
    nombres: 'Ana',
    apellidos: 'Pérez',
    email: 'ana@correo.com',
    estado: 'ACTIVO',
    roles: nombre ? { nombre } : null,
  });

  beforeEach(() => {
    auth = jasmine.createSpyObj<Auth>('Auth', ['signIn', 'signOut', 'recuperarPassword']);
    auth.signOut.and.resolveTo({ error: null } as any);
    http = jasmine.createSpyObj<HttpClient>('HttpClient', ['get']);
    router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
    router.navigateByUrl.and.resolveTo(true);

    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideZonelessChangeDetection(),
        { provide: Auth, useValue: auth },
        { provide: HttpClient, useValue: http },
        { provide: Router, useValue: router },
      ],
    });

    component = TestBed.createComponent(Login).componentInstance;
    spyOn(console, 'log');
  });

  describe('validación del formulario', () => {
    it('no llama a Supabase si el formulario es inválido', async () => {
      await component.iniciarSesion(formInvalido);

      expect(auth.signIn).not.toHaveBeenCalled();
      expect(component.intentoEnviar).toBeTrue();
      expect(component.tipoMensaje).toBe('error');
      expect(component.mensaje).toBe('Revisa los campos marcados.');
    });

    it('no hace nada si ya hay un inicio de sesión en curso', async () => {
      component.cargando = true;

      await component.iniciarSesion(formValido);

      expect(auth.signIn).not.toHaveBeenCalled();
      expect(component.mensaje).toBe('');
    });

    it('usa el correo y la contraseña que rellenó el navegador sin avisar a la página', async () => {
      auth.signIn.and.resolveTo(errorSupabase({ code: 'invalid_credentials' }));
      const fixture = TestBed.createComponent(Login);
      await fixture.whenStable();
      const pantalla = fixture.nativeElement as HTMLElement;
      pantalla.querySelector<HTMLInputElement>('#email')!.value = 'ana@correo.com';
      pantalla.querySelector<HTMLInputElement>('#password')!.value = 'clave123';

      pantalla.querySelector<HTMLButtonElement>('.submit-button')!.click();
      await fixture.whenStable();

      expect(auth.signIn).toHaveBeenCalledOnceWith('ana@correo.com', 'clave123');
    });

    it('envía el correo sin espacios al iniciar sesión', async () => {
      component.email = '  ana@correo.com  ';
      component.password = 'clave123';
      auth.signIn.and.resolveTo(errorSupabase({ code: 'invalid_credentials' }));

      await component.iniciarSesion(formValido);

      expect(auth.signIn).toHaveBeenCalledWith('ana@correo.com', 'clave123');
    });
  });

  describe('errores de Supabase', () => {
    const casos: { descripcion: string; error: object; esperado: string }[] = [
      {
        descripcion: 'credenciales incorrectas (código)',
        error: { code: 'invalid_credentials' },
        esperado: 'Correo o contraseña incorrectos.',
      },
      {
        descripcion: 'credenciales incorrectas (mensaje)',
        error: { message: 'Invalid login credentials' },
        esperado: 'Correo o contraseña incorrectos.',
      },
      {
        descripcion: 'correo no confirmado',
        error: { code: 'email_not_confirmed' },
        esperado: 'Tu correo aún no está confirmado. Revisa tu bandeja de entrada.',
      },
      {
        descripcion: 'demasiados intentos',
        error: { status: 429 },
        esperado: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
      },
      {
        descripcion: 'sin conexión',
        error: { message: 'Failed to fetch' },
        esperado: 'No se pudo conectar con el servicio de autenticación. Revisa tu conexión.',
      },
      {
        descripcion: 'error desconocido',
        error: { message: 'algo raro' },
        esperado: 'No se pudo iniciar sesión. Inténtalo nuevamente.',
      },
    ];

    for (const caso of casos) {
      it(`muestra un mensaje claro: ${caso.descripcion}`, async () => {
        auth.signIn.and.resolveTo(errorSupabase(caso.error));

        await component.iniciarSesion(formValido);

        expect(component.tipoMensaje).toBe('error');
        expect(component.mensaje).toBe(caso.esperado);
        expect(http.get).not.toHaveBeenCalled();
        expect(component.cargando).toBeFalse();
      });
    }
  });

  describe('redirección según el rol', () => {
    const rutas: [string, string][] = [
      ['ADMINISTRADORA', '/admin'],
      ['RESPONSABLE_AEROLINEA', '/planning-aerolinea'],
      ['PLANIFICADOR', '/planning-agapex'],
      ['CONDUCTOR', '/driver'],
      ['PASAJERO', '/passenger'],
    ];

    for (const [rol, ruta] of rutas) {
      it(`${rol} entra a ${ruta}`, async () => {
        auth.signIn.and.resolveTo(sesionOk);
        http.get.and.returnValue(of(usuarioConRol(rol)));

        await component.iniciarSesion(formValido);

        expect(router.navigateByUrl).toHaveBeenCalledWith(ruta);
        expect(auth.signOut).not.toHaveBeenCalled();
      });
    }

    it('envía el token de la sesión al backend', async () => {
      auth.signIn.and.resolveTo(sesionOk);
      http.get.and.returnValue(of(usuarioConRol('PLANIFICADOR')));

      await component.iniciarSesion(formValido);

      expect(http.get).toHaveBeenCalledWith('http://localhost:3000/auth/me', {
        headers: { Authorization: 'Bearer token-prueba' },
      });
    });

    it('cierra la sesión si el rol no está habilitado en la web', async () => {
      auth.signIn.and.resolveTo(sesionOk);
      http.get.and.returnValue(of(usuarioConRol('ROL_DESCONOCIDO')));

      await component.iniciarSesion(formValido);

      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(auth.signOut).toHaveBeenCalled();
      expect(component.mensaje).toBe('Tu perfil todavía no está habilitado.');
    });
  });

  describe('errores del backend (/auth/me)', () => {
    beforeEach(() => auth.signIn.and.resolveTo(sesionOk));

    it('avisa cuando el backend está apagado', async () => {
      http.get.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

      await component.iniciarSesion(formValido);

      expect(auth.signOut).toHaveBeenCalled();
      expect(component.mensaje).toBe(
        'No se pudo conectar con el servidor de AGAPEX. Verifica que el backend esté encendido.'
      );
    });

    it('muestra el mensaje que envía el backend', async () => {
      http.get.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 403, error: { message: 'Usuario inactivo' } }))
      );

      await component.iniciarSesion(formValido);

      expect(auth.signOut).toHaveBeenCalled();
      expect(component.tipoMensaje).toBe('error');
      expect(component.mensaje).toBe('Usuario inactivo');
    });

    it('usa un mensaje genérico ante un error inesperado', async () => {
      http.get.and.returnValue(throwError(() => new Error('fallo')));

      await component.iniciarSesion(formValido);

      expect(component.mensaje).toBe('No se pudo completar el inicio de sesión.');
      expect(component.cargando).toBeFalse();
    });
  });

  describe('recuperar contraseña', () => {
    it('pide el correo si está vacío', async () => {
      component.email = '   ';

      await component.recuperarPassword();

      expect(auth.recuperarPassword).not.toHaveBeenCalled();
      expect(component.tipoMensaje).toBe('error');
      expect(component.mensaje).toBe(
        'Primero escribe tu correo electrónico para recuperar tu contraseña.'
      );
    });

    it('envía el correo en minúsculas y sin espacios', async () => {
      component.email = '  Ana@Correo.COM ';
      auth.recuperarPassword.and.resolveTo({ data: {}, error: null } as any);

      await component.recuperarPassword();

      expect(auth.recuperarPassword).toHaveBeenCalledWith('ana@correo.com');
      expect(component.tipoMensaje).toBe('exito');
    });

    it('muestra el error de Supabase si no se pudo enviar', async () => {
      component.email = 'ana@correo.com';
      auth.recuperarPassword.and.resolveTo({ data: null, error: { message: 'límite alcanzado' } } as any);

      await component.recuperarPassword();

      expect(component.tipoMensaje).toBe('error');
      expect(component.mensaje).toBe('No se pudo enviar el correo: límite alcanzado');
    });

    it('muestra un error si la petición falla', async () => {
      component.email = 'ana@correo.com';
      auth.recuperarPassword.and.rejectWith(new Error('sin red'));

      await component.recuperarPassword();

      expect(component.mensaje).toBe('Ocurrió un error al enviar el correo.');
      expect(component.cargando).toBeFalse();
    });
  });

  it('alterna la visibilidad de la contraseña', () => {
    expect(component.mostrarPassword).toBeFalse();
    component.cambiarVisibilidad();
    expect(component.mostrarPassword).toBeTrue();
  });
});
