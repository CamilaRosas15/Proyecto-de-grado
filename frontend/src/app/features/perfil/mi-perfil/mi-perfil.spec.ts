import { MiPerfil } from './mi-perfil';
import { Auth } from '../../../core/services/auth';
import { Cuentas, Perfil } from '../../../core/services/cuentas';
import { Modal } from '../../../core/services/modal';

describe('MiPerfil (unitarias)', () => {
  let cuentas: jasmine.SpyObj<Cuentas>;
  let auth: jasmine.SpyObj<Auth>;
  let modal: jasmine.SpyObj<Modal>;
  let componente: MiPerfil;

  const conductor: Perfil = {
    id: 'u1',
    nombres: 'Pedro',
    apellidos: 'Rojas',
    email: 'pedro@correo.com',
    estado: 'ACTIVO',
    rol: 'CONDUCTOR',
    area_id: null,
    area_nombre: null,
    grupo: null,
    conductor: { telefono: '70000000', tipo: 'BUS', licencia_numero: 'L-1', licencia_vence: '2027-01-05' },
  };

  function escribirPassword(actual: string, nueva: string, repetida: string) {
    componente.passwordActual.set(actual);
    componente.passwordNueva.set(nueva);
    componente.passwordRepetida.set(repetida);
  }

  beforeEach(async () => {
    cuentas = jasmine.createSpyObj<Cuentas>('Cuentas', ['miPerfil', 'actualizarMiPerfil']);
    auth = jasmine.createSpyObj<Auth>('Auth', ['cambiarPassword']);
    modal = jasmine.createSpyObj<Modal>('Modal', ['exito', 'error', 'confirmar']);
    cuentas.miPerfil.and.resolveTo(conductor);
    componente = new MiPerfil(cuentas, auth, modal);
    await componente.ngOnInit();
  });

  it('1. el conductor ve su vehículo y licencia, y puede editar su teléfono', () => {
    const datos = componente.datos();

    expect(datos.find(d => d.nombre === 'Vehículo')?.valor).toBe('Bus');
    expect(datos.find(d => d.nombre === 'Vencimiento de la licencia')?.valor).toBe('05/ene/2027');
    expect(componente.tieneContacto()).toBeTrue();
    expect(componente.telefono()).toBe('70000000');
  });

  it('2. la planificadora no tiene teléfono ni datos de conductor', async () => {
    cuentas.miPerfil.and.resolveTo({ ...conductor, rol: 'PLANIFICADOR', conductor: undefined });

    await componente.cargar();

    expect(componente.tieneContacto()).toBeFalse();
    expect(componente.datos().map(d => d.nombre)).toEqual(['Nombre completo', 'Correo', 'Rol']);
  });

  it('3. no envía la contraseña si las nuevas no coinciden o es muy corta', async () => {
    escribirPassword('actual123', 'nueva1234', 'otra12345');
    await componente.cambiarPassword();
    escribirPassword('actual123', 'corta', 'corta');
    await componente.cambiarPassword();

    expect(auth.cambiarPassword).not.toHaveBeenCalled();
    expect(modal.error).toHaveBeenCalledTimes(2);
  });

  it('4. avisa si la contraseña actual es incorrecta y conserva lo escrito', async () => {
    auth.cambiarPassword.and.resolveTo({ error: { code: 'invalid_credentials' } } as any);
    escribirPassword('equivocada', 'nueva1234', 'nueva1234');

    await componente.cambiarPassword();

    expect(modal.error).toHaveBeenCalledWith('La contraseña actual no es correcta.', 'No se pudo cambiar');
    expect(componente.passwordNueva()).toBe('nueva1234');
  });

  it('5. cambia la contraseña y limpia los campos', async () => {
    auth.cambiarPassword.and.resolveTo({ error: null } as any);
    escribirPassword('actual123', 'nueva1234', 'nueva1234');

    await componente.cambiarPassword();

    expect(auth.cambiarPassword).toHaveBeenCalledOnceWith('pedro@correo.com', 'actual123', 'nueva1234');
    expect(componente.passwordActual()).toBe('');
    expect(modal.exito).toHaveBeenCalled();
  });

  it('9. el conductor envía solo su teléfono', async () => {
    cuentas.actualizarMiPerfil.and.resolveTo({ mensaje: 'ok' });
    componente.telefono.set(' 76666666 ');

    await componente.guardarContacto();

    expect(cuentas.actualizarMiPerfil).toHaveBeenCalledOnceWith({ telefono: '76666666' });
  });

  describe('dirección del pasajero', () => {
    beforeEach(async () => {
      cuentas.miPerfil.and.resolveTo({
        ...conductor,
        rol: 'PASAJERO',
        conductor: undefined,
        pasajero: { telefono: '7', direccion: 'Av. 1', referencia: null, latitud: -17.78, longitud: -63.18 },
      });
      cuentas.actualizarMiPerfil.and.resolveTo({ mensaje: 'ok' });
      await componente.cargar();
    });

    it('6. envía el teléfono, la dirección y el punto en una sola edición', async () => {
      componente.direccion.set('  Av. Banzer 100 ');
      componente.punto.set({ latitud: -17.7, longitud: -63.1 });

      componente.telefono.set('75555555');

      await componente.guardarContacto();

      expect(modal.confirmar).not.toHaveBeenCalled();
      expect(cuentas.actualizarMiPerfil).toHaveBeenCalledOnceWith({
        telefono: '75555555',
        direccion: 'Av. Banzer 100',
        referencia: '',
        latitud: -17.7,
        longitud: -63.1,
      });
    });

    it('7. si cambia el texto pero no el punto, pregunta antes de guardar', async () => {
      modal.confirmar.and.resolveTo(false);
      componente.direccion.set('Av. Banzer 100');

      await componente.guardarContacto();

      expect(modal.confirmar).toHaveBeenCalled();
      expect(cuentas.actualizarMiPerfil).not.toHaveBeenCalled();
    });

    it('8. no guarda si falta marcar el punto', async () => {
      componente.punto.set(null);

      await componente.guardarContacto();

      expect(modal.error).toHaveBeenCalled();
      expect(cuentas.actualizarMiPerfil).not.toHaveBeenCalled();
    });
  });
});
