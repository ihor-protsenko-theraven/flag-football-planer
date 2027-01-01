import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../services/toast.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  const signInWithGoogle = vi.fn();
  const isAdmin = vi.fn();
  const error = vi.fn();

  function setup(returnUrl?: string) {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideTranslateService(),
      { provide: AuthService, useValue: { signInWithGoogle, isAdmin } },
      { provide: ToastService, useValue: { error } },
      { provide: ActivatedRoute, useValue: { snapshot: { queryParams: { returnUrl } } } }
    ] });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    return { component: TestBed.createComponent(LoginComponent).componentInstance, navigate };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    signInWithGoogle.mockResolvedValue({ uid: 'alice' });
    isAdmin.mockResolvedValue(false);
  });

  it.each([
    ['/trainings/new', '/trainings/new'],
    [undefined, '/trainings'],
    ['//evil.example', '/trainings'],
    ['https://evil.example', '/trainings'],
  ])('returnUrl %s leads to %s', async (returnUrl, target) => {
    const { component, navigate } = setup(returnUrl);
    await component.signIn();
    expect(navigate).toHaveBeenCalledWith(target);
  });

  it('does not take a regular coach to the admin area', async () => {
    const { component, navigate } = setup('/admin');
    await component.signIn();
    expect(error).toHaveBeenCalledWith('ADMIN_LOGIN.FORBIDDEN');
    expect(navigate).toHaveBeenCalledWith('/trainings');
  });

  it.each([
    ['auth/popup-closed-by-user', []],
    ['auth/popup-blocked', ['LOGIN.POPUP_BLOCKED']],
    ['auth/operation-not-allowed', ['LOGIN.ERROR']],
  ])('handles %s', async (code, messages) => {
    signInWithGoogle.mockRejectedValue({ code });
    const { component, navigate } = setup();
    await component.signIn();
    expect(error.mock.calls.flat()).toEqual(messages);
    expect(navigate).not.toHaveBeenCalled();
    expect(component.isLoading()).toBe(false);
  });
});
