import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PlanningAgapex } from './planning-agapex';

describe('PlanningAgapex', () => {
  let component: PlanningAgapex;
  let fixture: ComponentFixture<PlanningAgapex>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlanningAgapex]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PlanningAgapex);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
