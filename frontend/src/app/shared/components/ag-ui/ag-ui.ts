import { Component, Input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-ag-ui',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './ag-ui.html',
  styleUrl: './ag-ui.scss'
})
export class AgUi {
  @Input() profileName = '';
  @Input() userName = '';
  @Input() mainLabel = '';
  @Input() mainIcon = '';
  @Input() userInitials = '';

  @Input() layout: 'desktop' | 'mobile' = 'desktop';

  @Input() mobileTheme: 'driver' | 'passenger' = 'driver';
  @Input() mobileTitle = '';

  @Input() mobileNavItems: {
    label: string;
    icon: string;
    route: string;
  }[] = [];
}
