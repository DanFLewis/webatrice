import { beforeEach, describe, expect, it } from 'vitest';
import {
  isRegistrationDisabledError,
  isRegistrationGloballyDisabled,
  registrationDisabledHosts,
  registrationRequiredHosts,
} from './registrationConfig';

describe('registrationConfig', () => {
  beforeEach(() => {
    window.localStorage.clear();
    registrationDisabledHosts.clear();
  });

  it('parses VITE_DISABLE_REGISTRATION flag values', () => {
    expect(isRegistrationGloballyDisabled(true)).toBe(true);
    expect(isRegistrationGloballyDisabled('true')).toBe(true);
    expect(isRegistrationGloballyDisabled('TRUE')).toBe(true);
    expect(isRegistrationGloballyDisabled('1')).toBe(true);
    expect(isRegistrationGloballyDisabled('yes')).toBe(true);
    expect(isRegistrationGloballyDisabled('false')).toBe(false);
    expect(isRegistrationGloballyDisabled('0')).toBe(false);
    expect(isRegistrationGloballyDisabled('')).toBe(false);
    expect(isRegistrationGloballyDisabled(undefined)).toBe(false);
  });

  it('recognizes server registration-disabled error messages', () => {
    expect(isRegistrationDisabledError('Registration is currently disabled')).toBe(true);
    expect(isRegistrationDisabledError('Registration is disabled on this server')).toBe(true);
    expect(isRegistrationDisabledError('Username is taken')).toBe(false);
    expect(isRegistrationDisabledError(null)).toBe(false);
  });

  it('persists disabled hosts in localStorage and supports clearing', () => {
    registrationDisabledHosts.markDisabled('private.example.com:4748');
    expect(registrationDisabledHosts.get().has('private.example.com:4748')).toBe(true);
    expect(registrationDisabledHosts.get().has('public.example.com:4748')).toBe(false);

    registrationDisabledHosts.clear('private.example.com:4748');
    expect(registrationDisabledHosts.get().has('private.example.com:4748')).toBe(false);
  });

  it('remembers hosts that require registration, across reloads of the store', () => {
    registrationRequiredHosts.clear();
    registrationRequiredHosts.markRequired('play.example:4748');
    registrationRequiredHosts.markRequired('');
    expect([...registrationRequiredHosts.get()]).toEqual(['play.example:4748']);
    expect(JSON.parse(window.localStorage.getItem('webatrice.registrationRequiredHosts') ?? '[]')).toEqual(['play.example:4748']);
    registrationRequiredHosts.clear();
    expect(registrationRequiredHosts.get().size).toBe(0);
  });
});
