import { Component } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AgUi],
  templateUrl: './admin.html',
  styleUrl: './admin.scss'
})
export class Admin {}
