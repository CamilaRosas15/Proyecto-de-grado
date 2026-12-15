import { ListaDetalle, ListasTransporte, PasajeroDisponible } from '../../../core/services/listas-transporte';
import { Modal } from '../../../core/services/modal';
import { CrearLista } from './crear-lista';

describe('CrearLista', () => {
  let listas: jasmine.SpyObj<ListasTransporte>;
  let modal: jasmine.SpyObj<Modal>;
  let componente: CrearLista;

  const disponible = (id: string, nombres: string): PasajeroDisponible => ({
    pasajero_id: id,
    grupo: 'A',
    pasajeros: { id, usuarios: { nombres, apellidos: '' } },
  });

  beforeEach(() => {
    listas = jasmine.createSpyObj<ListasTransporte>('ListasTransporte', [
      'getAreas', 'getLista', 'getPasajeros', 'crearLista', 'editarLista',
    ]);
    modal = jasmine.createSpyObj<Modal>('Modal', ['exito']);
    listas.getLista.and.resolveTo({
      id: 'l1', area_id: 'a1', area_nombre: 'Rampa', grupo: 'A',
      fecha_servicio: '2099-01-05', turno: 'MANANA', estado: 'PUBLICADA',
      pasajeros: [{ pasajero_id: 'ana', nombres: 'Ana' }, { pasajero_id: 'luis', nombres: 'Luis' }],
    } as ListaDetalle);
    listas.getPasajeros.and.resolveTo([disponible('ana', 'Ana'), disponible('maria', 'María')]);
    componente = new CrearLista(listas, modal);
  });

  it('1. al crear carga las áreas y no busca ninguna lista', async () => {
    listas.getAreas.and.resolveTo([]);
    await componente.ngOnInit();
    expect(listas.getAreas).toHaveBeenCalled();
    expect(listas.getLista).not.toHaveBeenCalled();
  });

  it('2. al editar llena los datos, marca a los incluidos y muestra a quien ya no está en el grupo', async () => {
    componente.listaId = 'l1';
    await componente.ngOnInit();

    expect(componente.turno()).toBe('MANANA');
    expect([...componente.seleccionados()]).toEqual(['ana', 'luis']);
    expect(componente.pasajeros().map(p => p.pasajero_id)).toEqual(['ana', 'luis', 'maria']);
  });

  it('3. quitar a un pasajero y agregar a otro envía la lista corregida y vuelve al detalle', async () => {
    listas.editarLista.and.resolveTo({ mensaje: 'ok', lista: {} as ListaDetalle });
    const verLista = spyOn(componente.verLista, 'emit');
    componente.listaId = 'l1';
    await componente.ngOnInit();

    componente.toggle('luis');
    componente.toggle('maria');
    await componente.guardarLista();

    expect(listas.editarLista).toHaveBeenCalledOnceWith('l1', {
      fecha_servicio: '2099-01-05', turno: 'MANANA', pasajero_ids: ['ana', 'maria'],
    });
    expect(listas.crearLista).not.toHaveBeenCalled();
    expect(verLista).toHaveBeenCalledOnceWith('l1');
  });
});
