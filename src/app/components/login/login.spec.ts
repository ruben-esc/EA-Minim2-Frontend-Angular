import { Signal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AuthService } from '../../services/auth.service';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let component: Login;
  let deniedError: ReturnType<typeof signal<string>>;
  let mockAuth: {
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
    accessDeniedError: Signal<string>;
  };

  beforeEach(async () => {
    deniedError = signal('');
    mockAuth = {
      login: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn(),
      accessDeniedError: deniedError.asReadonly(),
    };

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [{ provide: AuthService, useValue: mockAuth }],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('calls AuthService.login with returnUrl', async () => {
    fixture.componentRef.setInput('returnUrl', '/users');
    await component.login();

    expect(mockAuth.login).toHaveBeenCalledWith('/users');
  });

  it('shows an error message if redirecting to Keycloak fails', async () => {
    mockAuth.login.mockRejectedValueOnce(new Error('Keycloak down'));
    await component.login();
    fixture.detectChanges();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('.alert');
    expect(alert?.textContent?.trim()).toBe(
      'No se pudo conectar con Keycloak para iniciar sesión.',
    );
    expect(component.redirecting()).toBe(false);
  });

  it('shows the access denied message and switch account action for non-admin sessions', () => {
    deniedError.set('Acceso denegado: este panel es exclusivo para administradores.');
    fixture.detectChanges();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('.alert');
    expect(alert?.textContent?.trim()).toBe(
      'Acceso denegado: este panel es exclusivo para administradores.',
    );
    expect(component.hasDeniedSession()).toBe(true);

    component.switchAccount();
    expect(mockAuth.logout).toHaveBeenCalledTimes(1);
  });
});
