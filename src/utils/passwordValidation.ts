export interface PasswordValidationResult {
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  isValid: boolean;
}

export const PASSWORD_REQUIREMENT_ITEMS: Array<{
  key: keyof Omit<PasswordValidationResult, 'isValid'>;
  label: string;
}> = [
  { key: 'hasMinLength', label: '8+ أحرف' },
  { key: 'hasUppercase', label: 'حرف كبير (A-Z)' },
  { key: 'hasLowercase', label: 'حرف صغير (a-z)' },
  { key: 'hasNumber', label: 'رقم (0-9)' },
  { key: 'hasSpecial', label: 'رمز خاص (!@#)' },
];

export const PASSWORD_POLICY_ERROR_AR =
  'يجب أن تتكوّن كلمة المرور من 8 أحرف على الأقل وتشمل حرفاً كبيراً وصغيراً ورقماً ورمزاً خاصاً.';

export function evaluatePasswordPolicy(password: string): PasswordValidationResult {
  const value = password || '';
  const hasMinLength = value.length >= 8;
  const hasUppercase = /[A-Z]/.test(value);
  const hasLowercase = /[a-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(value);

  return {
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    isValid:
      hasMinLength &&
      hasUppercase &&
      hasLowercase &&
      hasNumber &&
      hasSpecial,
  };
}
