import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-ag-ui',
  standalone: true,
  imports: [],
  templateUrl: './ag-ui.html',
  styleUrl: './ag-ui.scss'
})
export class AgUi {
  @Input() profileName = '';
  @Input() userName = '';
  @Input() mainLabel = '';
  @Input() mainIcon = '';
  @Input() userInitials = '';
}
