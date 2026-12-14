import { HttpClient } from '@angular/common/http';

import { Admin } from './admin';
import { Auth } from '../../core/services/auth';
import { Modal } from '../../core/services/modal';

describe('Admin (unitarias)', () => {
  let admin: Admin;
  let cargarRoles: jasmine.Spy;
  let cargarAreas: jasmine.Spy;

  beforeEach(() => {
    const http = jasmine.createSpyObj<HttpClient>('HttpClient', ['get', 'post']);
    const auth = jasmine.createSpyObj<Auth>('Auth', ['getSession']);

    const modal = jasmine.createSpyObj<Modal>('Modal', ['exito', 'error']);

    admin = new Admin(http, auth, modal);
    cargarRoles = spyOn(admin, 'cargarRoles').and.resolveTo();
    cargarAreas = spyOn(admin, 'cargarAreas').and.resolveTo();
  });

  it('1. arranca en la vista Inicio (ya no queda en blanco)', () => {
    expect(admin.vistaActual).toBe('inicio');
  });

  it('2. el menú lateral tiene "Inicio" primero y luego "Crear cuenta"', () => {
    expect(admin.desktopNavItems.map(item => item.route)).toEqual(['inicio', 'crear-cuenta']);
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
});
