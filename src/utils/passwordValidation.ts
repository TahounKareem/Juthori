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
  { key: 'hasMinLength', label: '8+ خانات' },
  { key: 'hasUppercase', label: 'حرف كبير' },
  { key: 'hasNumber', label: 'رقم' },
  { key: 'hasSpecial', label: 'رمز (!@#)' },
];

export const PASSWORD_POLICY_ERROR_AR =
  'يجب أن تتكوّن كلمة المرور من 8 خانات على الأقل وتشمل حرفاً كبيراً ورقماً ورمزاً (!@#).';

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
      hasNumber &&
      hasSpecial,
  };
}
