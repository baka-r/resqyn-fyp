import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '@resqyn/shared';

export interface AccountValues {
  displayName: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface AccountPlan {
  errors: Record<string, string>;
  /** Present when the name changed and is valid. */
  profile?: UpdateProfileInput;
  /** Present when a password change was asked for and is valid. */
  password?: ChangePasswordInput;
  /** Whether the form holds anything to save (valid or not). */
  hasChanges: boolean;
}

/** Works out what "Save changes" has to send: the name when it changed, the password when filled in. */
export function planAccountSave(values: AccountValues, currentName: string | null): AccountPlan {
  const errors: Record<string, string> = {};
  const plan: AccountPlan = { errors, hasChanges: false };

  if (values.displayName.trim() !== (currentName ?? '').trim()) {
    plan.hasChanges = true;
    const parsed = updateProfileSchema.safeParse({ displayName: values.displayName });
    if (parsed.success) plan.profile = parsed.data;
    else errors['displayName'] = parsed.error.issues[0]?.message ?? 'Enter your name';
  }

  const wantsPassword = Boolean(
    values.currentPassword || values.newPassword || values.confirmPassword,
  );
  if (wantsPassword) {
    plan.hasChanges = true;
    const parsed = changePasswordSchema.safeParse({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? 'newPassword');
        errors[field] ??= issue.message;
      }
    }
    if (!values.confirmPassword) errors['confirmPassword'] = 'Repeat the new password';
    else if (values.confirmPassword !== values.newPassword)
      errors['confirmPassword'] = 'The passwords do not match';
    if (parsed.success && !errors['confirmPassword']) plan.password = parsed.data;
  }
  return plan;
}
