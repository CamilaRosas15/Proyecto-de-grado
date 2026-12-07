import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AgButton } from './ag-button';

describe('AgButton', () => {
  let component: AgButton;
  let fixture: ComponentFixture<AgButton>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgButton]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AgButton);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
