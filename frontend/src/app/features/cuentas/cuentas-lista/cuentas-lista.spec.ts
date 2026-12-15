import { signal } from '@angular/core';

import { CuentasLista } from './cuentas-lista';
import { Cuenta, Cuentas } from '../../../core/services/cuentas';
import { Modal } from '../../../core/services/modal';

describe('CuentasLista (unitarias)', () => {
  let servicio: jasmine.SpyObj<Cuentas>;
  let modal: jasmine.SpyObj<Modal>;
  let lista: CuentasLista;

  const cuenta = (id: string, nombres: string, rol: string, estado = 'ACTIVO'): Cuenta => ({
    id, nombres, apellidos: 'Suárez', email: `${id}@correo.com`, rol, estado, es_propia: false,
  });

  beforeEach(async () => {
    servicio = jasmine.createSpyObj<Cuentas>('Cuentas', ['listar', 'cambiarEstado'], {
      filtros: signal({ texto: '', rol: '', estado: '' }),
    });
    modal = jasmine.createSpyObj<Modal>('Modal', ['confirmar', 'exito', 'error']);
    servicio.listar.and.resolveTo([
      cuenta('u1', 'Pedro', 'CONDUCTOR'),
      cuenta('u2', 'Ana', 'PASAJERO'),
      cuenta('u3', 'Luis', 'CONDUCTOR', 'INACTIVO'),
    ]);
    lista = new CuentasLista(servicio, modal);
    await lista.ngOnInit();
  });

  it('1. busca sin importar tildes ni mayúsculas', () => {
    servicio.filtros.set({ texto: 'ana SUAREZ', rol: '', estado: '' });

    expect(lista.filtradas().map(c => c.id)).toEqual(['u2']);
  });

  it('2. combina los filtros de rol y estado', () => {
    servicio.filtros.set({ texto: '', rol: 'CONDUCTOR', estado: 'INACTIVO' });

    expect(lista.filtradas().map(c => c.id)).toEqual(['u3']);
  });

  it('3. al confirmar, desactiva la cuenta y actualiza la tabla', async () => {
    modal.confirmar.and.resolveTo(true);
    servicio.cambiarEstado.and.resolveTo({ mensaje: 'ok' });

    await lista.cambiarEstado(lista.cuentas()[0]);

    expect(servicio.cambiarEstado).toHaveBeenCalledOnceWith('u1', 'INACTIVO');
    expect(lista.cuentas()[0].estado).toBe('INACTIVO');
  });

  it('4. si se cancela, no cambia nada', async () => {
    modal.confirmar.and.resolveTo(false);

    await lista.cambiarEstado(lista.cuentas()[0]);

    expect(servicio.cambiarEstado).not.toHaveBeenCalled();
  });

  it('5. si el servidor falla, la cuenta conserva su estado', async () => {
    modal.confirmar.and.resolveTo(true);
    servicio.cambiarEstado.and.rejectWith(new Error('fallo'));

    await lista.cambiarEstado(lista.cuentas()[2]);

    expect(lista.cuentas()[2].estado).toBe('INACTIVO');
    expect(modal.error).toHaveBeenCalled();
  });
});
