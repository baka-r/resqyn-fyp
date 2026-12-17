import { describe, expect, it } from 'vitest';
import { planAccountSave } from './validation';

const base = {
  displayName: 'Ada Lovelace',
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

describe('planAccountSave', () => {
  it('has nothing to save when nothing changed', () => {
    const plan = planAccountSave(base, 'Ada Lovelace');
    expect(plan.hasChanges).toBe(false);
    expect(plan.errors).toEqual({});
    expect(plan.profile).toBeUndefined();
    expect(plan.password).toBeUndefined();
  });

  it('sends the trimmed name when it changed', () => {
    const plan = planAccountSave({ ...base, displayName: '  Ada King ' }, 'Ada Lovelace');
    expect(plan.profile).toEqual({ displayName: 'Ada King' });
    expect(plan.errors).toEqual({});
  });

  it('refuses a too short name', () => {
    const plan = planAccountSave({ ...base, displayName: 'A' }, 'Ada Lovelace');
    expect(plan.profile).toBeUndefined();
    expect(plan.errors['displayName']).toBeTruthy();
  });

  it('treats a missing current name as empty', () => {
    expect(planAccountSave({ ...base, displayName: '' }, null).hasChanges).toBe(false);
  });

  it('validates a password change and its confirmation', () => {
    const ok = planAccountSave(
      {
        ...base,
        currentPassword: 'old-password-123',
        newPassword: 'a-new-password-456',
        confirmPassword: 'a-new-password-456',
      },
      'Ada Lovelace',
    );
    expect(ok.errors).toEqual({});
    expect(ok.password).toEqual({
      currentPassword: 'old-password-123',
      newPassword: 'a-new-password-456',
    });

    const mismatch = planAccountSave(
      {
        ...base,
        currentPassword: 'old-password-123',
        newPassword: 'a-new-password-456',
        confirmPassword: 'different-password-1',
      },
      'Ada Lovelace',
    );
    expect(mismatch.errors['confirmPassword']).toBe('The passwords do not match');
    expect(mismatch.password).toBeUndefined();
  });

  it('asks for every missing password field', () => {
    const plan = planAccountSave({ ...base, newPassword: 'a-new-password-456' }, 'Ada Lovelace');
    expect(plan.hasChanges).toBe(true);
    expect(plan.errors['currentPassword']).toBeTruthy();
    expect(plan.errors['confirmPassword']).toBe('Repeat the new password');
  });

  it('rejects a short new password and reuse of the current one', () => {
    const short = planAccountSave(
      {
        ...base,
        currentPassword: 'old-password-123',
        newPassword: 'short',
        confirmPassword: 'short',
      },
      'Ada Lovelace',
    );
    expect(short.errors['newPassword']).toBeTruthy();
    const same = planAccountSave(
      {
        ...base,
        currentPassword: 'old-password-123',
        newPassword: 'old-password-123',
        confirmPassword: 'old-password-123',
      },
      'Ada Lovelace',
    );
    expect(same.errors['newPassword']).toBeTruthy();
  });
});
