
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-ag-button',
  standalone: true,
  imports: [],
  templateUrl: './ag-button.html',
  styleUrl: './ag-button.scss'
})
export class AgButton {

  @Input() variant: 'primary' | 'secondary' | 'outline' = 'primary';

  @Input() type: 'button' | 'submit' | 'reset' = 'button';

  @Input() disabled = false;

  @Output() clicked = new EventEmitter<void>();

  onClick(): void {
    if (!this.disabled) {
      this.clicked.emit();
    }
  }
}

