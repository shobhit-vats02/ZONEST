/// <reference types="jest" />
import {
  forgotPasswordSchema,
  loginSchema,
  onboardingStep1Schema,
  onboardingStep2Schema,
  onboardingStep3Schema,
  parseBudgetText,
  registerSchema,
} from '../validation';

describe('auth schemas', () => {
  it('register rejects mismatched passwords on the confirm field', () => {
    const result = registerSchema.safeParse({
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'passw0rd',
      confirmPassword: 'passw0rd!',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === 'confirmPassword')).toBe(true);
    }
  });

  it('register requires 8+ chars with a letter and a number', () => {
    expect(
      registerSchema.safeParse({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'abcdefgh',
        confirmPassword: 'abcdefgh',
      }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'abcd1234',
        confirmPassword: 'abcd1234',
      }).success,
    ).toBe(true);
  });

  it('login rejects malformed email but does not enforce strength', () => {
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: '' }).success).toBe(false);
  });
});

describe('onboarding schemas', () => {
  it('step 1 requires name and city; phone/intro optional', () => {
    expect(
      onboardingStep1Schema.safeParse({ fullName: 'A', phone: '', city: '', intro: '' }).success,
    ).toBe(false);
    expect(
      onboardingStep1Schema.safeParse({
        fullName: 'Ada Lovelace',
        phone: '+91 98765 43210',
        city: 'Vadodara',
        intro: '',
      }).success,
    ).toBe(true);
    expect(
      onboardingStep1Schema.safeParse({
        fullName: 'Ada Lovelace',
        phone: 'call me maybe',
        city: 'Vadodara',
        intro: '',
      }).success,
    ).toBe(false);
  });

  it('step 2 requires at least one intention', () => {
    expect(onboardingStep2Schema.safeParse({ intentions: [] }).success).toBe(false);
    expect(
      onboardingStep2Schema.safeParse({ intentions: ['looking_for_rental'] }).success,
    ).toBe(true);
  });

  it('step 3 rejects min budget above max budget, allows blanks', () => {
    const base = {
      preferredCity: '',
      preferredLocality: '',
      budgetMinText: '9000',
      budgetMaxText: '5000',
      moveInPeriod: 'flexible' as const,
      accommodationType: 'not_sure' as const,
    };
    expect(onboardingStep3Schema.safeParse(base).success).toBe(false);
    expect(
      onboardingStep3Schema.safeParse({ ...base, budgetMinText: '', budgetMaxText: '' }).success,
    ).toBe(true);
    expect(
      onboardingStep3Schema.safeParse({ ...base, budgetMinText: '5000', budgetMaxText: '9000' })
        .success,
    ).toBe(true);
  });

  it('parseBudgetText handles blanks and digits', () => {
    expect(parseBudgetText('')).toBeNull();
    expect(parseBudgetText('  ')).toBeNull();
    expect(parseBudgetText('8500')).toBe(8500);
  });
});
