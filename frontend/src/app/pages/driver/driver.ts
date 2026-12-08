import { Component } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';

@Component({
  selector: 'app-driver',
  standalone: true,
  imports: [AgUi],
  templateUrl: './driver.html',
  styleUrl: './driver.scss'
})
export class Driver {
  navItems = [
    { label: 'Inicio', icon: '⌂', route: '/driver' },
    { label: 'Mis carreras', icon: '▣', route: '/driver/careers' },
    { label: 'Recorridos', icon: '↗', route: '/driver/routes' },
    { label: 'Notificaciones', icon: '♧', route: '/driver/notifications' }
  ];
}
