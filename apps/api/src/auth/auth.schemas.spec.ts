import { changePasswordSchema, loginSchema, registerSchema } from '@resqyn/shared';

const valid = {
  fullName: 'Ada Lovelace',
  email: ' Ada@Uni.edu ',
  password: 'twelve-chars!',
  acceptPrivacy: true,
};

describe('registration and sign-in payload validation (PB-09)', () => {
  it('normalises the e-mail address', () => {
    expect(registerSchema.parse(valid).email).toBe('ada@uni.edu');
  });

  it.each([
    ['a short password', { password: 'short-pass' }, 'password'],
    ['a 73-character password', { password: 'x'.repeat(73) }, 'password'],
    ['a malformed e-mail', { email: 'not-an-email' }, 'email'],
    ['a one-letter name', { fullName: 'A' }, 'fullName'],
    ['an unticked privacy notice', { acceptPrivacy: false }, 'acceptPrivacy'],
  ])('rejects %s', (_label, patch, field) => {
    const result = registerSchema.safeParse({ ...valid, ...patch });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toContain(field);
  });

  it('accepts exactly 12 characters', () => {
    expect(registerSchema.safeParse({ ...valid, password: '123456789012' }).success).toBe(true);
  });

  it('requires both fields to sign in', () => {
    expect(loginSchema.safeParse({ email: 'a@uni.edu', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: '', password: 'x' }).success).toBe(false);
  });

  it('refuses a new password equal to the current one', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'same-password-12',
      newPassword: 'same-password-12',
    });
    expect(result.success).toBe(false);
  });
});
