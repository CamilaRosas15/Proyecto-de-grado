
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AgModal } from './shared/components/ag-modal/ag-modal';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AgModal],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {}
