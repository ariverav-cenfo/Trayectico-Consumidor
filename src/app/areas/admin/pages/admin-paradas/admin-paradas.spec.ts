import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminParadas } from './admin-paradas';

describe('AdminParadas', () => {
  let component: AdminParadas;
  let fixture: ComponentFixture<AdminParadas>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminParadas],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminParadas);
    component = fixture.componentInstance;
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: '/api/admin/paradas' }).flush([]);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
