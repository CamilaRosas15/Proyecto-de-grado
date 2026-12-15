import { HttpClient } from '@angular/common/http';

import { Admin } from './admin';
import { Auth } from '../../core/services/auth';
import { Modal } from '../../core/services/modal';
import { CuentaDetalle, Cuentas } from '../../core/services/cuentas';

describe('Admin (unitarias)', () => {
  let admin: Admin;
  let cargarRoles: jasmine.Spy;
  let cargarAreas: jasmine.Spy;
  let cuentas: jasmine.SpyObj<Cuentas>;
  let modal: jasmine.SpyObj<Modal>;

  beforeEach(() => {
    const http = jasmine.createSpyObj<HttpClient>('HttpClient', ['get', 'post']);
    const auth = jasmine.createSpyObj<Auth>('Auth', ['getSession']);

    modal = jasmine.createSpyObj<Modal>('Modal', ['exito', 'error']);

    cuentas = jasmine.createSpyObj<Cuentas>('Cuentas', ['obtener', 'actualizar']);

    admin = new Admin(http, auth, modal, cuentas);
    cargarRoles = spyOn(admin, 'cargarRoles').and.resolveTo();
    cargarAreas = spyOn(admin, 'cargarAreas').and.resolveTo();
  });

  it('1. arranca en la vista Inicio (ya no queda en blanco)', () => {
    expect(admin.vistaActual).toBe('inicio');
  });

  it('2. el menú lateral tiene "Inicio", "Crear cuenta" y "Cuentas"', () => {
    expect(admin.desktopNavItems.map(item => item.route)).toEqual(['inicio', 'crear-cuenta', 'cuentas']);
    expect(admin.desktopNavItems[0].label).toBe('Inicio');
  });

  it('3. desde Inicio se puede ir a Crear cuenta', () => {
    admin.cambiarVista('crear-cuenta');

    expect(admin.vistaActual).toBe('crear-cuenta');
  });

  it('4. "Inicio" del menú vuelve a la bienvenida desde Crear cuenta', () => {
    admin.cambiarVista('crear-cuenta');

    admin.cambiarVista('inicio');

    expect(admin.vistaActual).toBe('inicio');
  });

  it('5. "Inicio" del menú también funciona estando dentro de un formulario', () => {
    admin.abrirFormulario('AGAPEX');

    admin.cambiarVista('inicio');

    expect(admin.vistaActual).toBe('inicio');
  });

  it('6. ignora una opción de menú desconocida y se queda en la vista actual', () => {
    admin.cambiarVista('crear-cuenta');

    admin.cambiarVista('opcion-inexistente');

    expect(admin.vistaActual).toBe('crear-cuenta');
  });

  it('7. abrir Planificadora AGAPEX muestra su formulario vacío y carga solo los roles', () => {
    admin.formulario.nombres = 'Texto anterior';

    admin.abrirFormulario('AGAPEX');

    expect(admin.vistaActual).toBe('formulario-usuario');
    expect(admin.tipoUsuario).toBe('AGAPEX');
    expect(admin.formulario.nombres).toBe('');
    expect(cargarRoles).toHaveBeenCalled();
    expect(cargarAreas).not.toHaveBeenCalled();
  });

  it('8. abrir Planificadora BOA carga roles y también áreas', () => {
    admin.abrirFormulario('AEROLINEA');

    expect(admin.tipoUsuario).toBe('AEROLINEA');
    expect(cargarRoles).toHaveBeenCalled();
    expect(cargarAreas).toHaveBeenCalled();
  });

  it('9. "Volver" desde un formulario regresa a Crear cuenta', () => {
    admin.registroPasajero();
    expect(admin.vistaActual).toBe('formulario-pasajero');

    admin.volverACuentas();

    expect(admin.vistaActual).toBe('crear-cuenta');
  });

  it('10. al cambiar de área se reinicia el grupo y se cargan sus grupos', () => {
    admin.areas = [{ id: 'a1', nombre: 'Mantenimiento' }];
    admin.formulario.grupo = 'B';
    admin.formulario.area_id = 'a1';

    admin.actualizarGrupos();

    expect(admin.formulario.grupo).toBe('');
    expect(admin.gruposDisponibles).toEqual(['A', 'B', 'C', 'D']);
  });

  const conductor: CuentaDetalle = {
    id: 'u1',
    nombres: 'Pedro',
    apellidos: 'Rojas',
    email: 'pedro@correo.com',
    estado: 'ACTIVO',
    rol: 'CONDUCTOR',
    area_id: null,
    grupo: null,
    conductor: { telefono: '70000000', tipo: 'BUS', licencia_numero: 'L-1', licencia_vence: '2027-01-01' },
  };

  it('11. editar un conductor abre su formulario con los datos llenos', async () => {
    cuentas.obtener.and.resolveTo(conductor);

    await admin.editarCuenta('u1');

    expect(admin.vistaActual).toBe('formulario-conductor');
    expect(admin.editandoId).toBe('u1');
    expect(admin.formulario.nombres).toBe('Pedro');
    expect(admin.formularioConductor.licencia_vence).toBe('2027-01-01');
  });

  it('12. guardar envía los cambios sin contraseña y vuelve a Cuentas', async () => {
    cuentas.obtener.and.resolveTo(conductor);
    cuentas.actualizar.and.resolveTo({ mensaje: 'ok' });
    await admin.editarCuenta('u1');
    admin.formularioConductor.licencia_vence = '2030-05-10';

    await admin.guardarCambios();

    const [id, datos] = cuentas.actualizar.calls.mostRecent().args;
    expect(id).toBe('u1');
    expect(datos).toEqual(jasmine.objectContaining({ nombres: 'Pedro', licencia_vence: '2030-05-10' }));
    expect('password' in datos).toBeFalse();
    expect(admin.vistaActual).toBe('cuentas');
  });

  it('13. si falla el guardado, se queda en el formulario y avisa', async () => {
    cuentas.obtener.and.resolveTo(conductor);
    cuentas.actualizar.and.rejectWith(new Error('fallo'));
    await admin.editarCuenta('u1');

    await admin.guardarCambios();

    expect(modal.error).toHaveBeenCalled();
    expect(admin.vistaActual).toBe('formulario-conductor');
    expect(admin.editandoId).toBe('u1');
  });

  it('14. editar un pasajero muestra sus coordenadas y rechaza unas inválidas', async () => {
    cuentas.obtener.and.resolveTo({
      ...conductor,
      rol: 'PASAJERO',
      area_id: 'a1',
      grupo: 'A',
      conductor: undefined,
      pasajero: { telefono: '7', direccion: 'Av. 1', latitud: -17.78, longitud: -63.18 },
    });
    await admin.editarCuenta('u1');
    expect(admin.formularioPasajero.coordenadas).toBe('-17.78, -63.18');

    admin.formularioPasajero.coordenadas = 'texto';
    await admin.guardarCambios();

    expect(cuentas.actualizar).not.toHaveBeenCalled();
    expect(modal.error).toHaveBeenCalled();
  });

  it('15. después de editar, crear una cuenta empieza con el formulario limpio', async () => {
    cuentas.obtener.and.resolveTo(conductor);
    await admin.editarCuenta('u1');

    admin.registroConductor();

    expect(admin.editandoId).toBeNull();
    expect(admin.formulario.nombres).toBe('');
    expect(admin.formularioConductor.telefono).toBe('');
  });
});
