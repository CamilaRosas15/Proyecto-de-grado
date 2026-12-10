
import { Component } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';

@Component({
  selector: 'app-passenger',
  standalone: true,
  imports: [AgUi],
  templateUrl: './passenger.html',
  styleUrl: './passenger.scss'
})
export class Passenger {
  navItems = [
    { label: 'Inicio', icon: '⌂', route: '/passenger' },
    { label: 'Transporte', icon: '▣', route: '/passenger/transport' },
    { label: 'Servicios', icon: '☷', route: '/passenger/services' },
    { label: 'Perfil', icon: '◉', route: '/passenger/profile' }
  ];
}
