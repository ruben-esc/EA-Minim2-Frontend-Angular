import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';

import { AuthService } from '../services/auth.service';
import { adminGuard, authGuard, guestGuard } from './auth.guard';

describe('auth guards', () => {
  let mockAuth: {
    isLoggedIn: ReturnType<typeof vi.fn>;
    isAdmin: ReturnType<typeof vi.fn>;
    clearLocalSession: ReturnType<typeof vi.fn>;
  };

  function run(guard: CanActivateFn, url = '/activities'): boolean | UrlTree {
    return TestBed.runInInjectionContext(
      () =>
        guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot) as boolean | UrlTree,
    );
  }

  function setup(loggedIn: boolean, admin: boolean): void {
    mockAuth = {
      isLoggedIn: vi.fn(() => loggedIn),
      isAdmin: vi.fn(() => admin),
      clearLocalSession: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: mockAuth }],
    });
  }

  it('authGuard sends a visitor without a session to the login, remembering the url', () => {
    setup(false, false);
    const result = run(authGuard, '/activities');
    expect(result.toString()).toBe('/login?returnUrl=%2Factivities');
  });

  it('authGuard lets an authenticated admin in', () => {
    setup(true, true);
    expect(run(authGuard)).toBe(true);
  });

  it('adminGuard clears session and redirects non-admin users to login', () => {
    setup(false, false);
    expect(run(adminGuard).toString()).toBe('/login');
    expect(mockAuth.clearLocalSession).toHaveBeenCalledTimes(1);
  });

  it('adminGuard lets an admin in', () => {
    setup(true, true);
    expect(run(adminGuard)).toBe(true);
  });

  it('guestGuard sends an authenticated admin to the home page', () => {
    setup(true, true);
    expect(run(guestGuard).toString()).toBe('/');
  });

  it('guestGuard lets a visitor without a session in', () => {
    setup(false, false);
    expect(run(guestGuard)).toBe(true);
  });
});
