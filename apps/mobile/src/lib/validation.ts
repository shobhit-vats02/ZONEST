import { z } from 'zod';

import {
  ACCOMMODATION_TYPE_KEYS,
  INTENTION_KEYS,
  MOVE_IN_PERIOD_KEYS,
} from '@/constants/onboarding';

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required.')
  .email('Enter a valid email address.');

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one number.');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.'),
});
export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.'),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

// --- Onboarding (per-step schemas; the wizard validates step by step) ------

export const onboardingStep1Schema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^[+\d][\d\s-]{7,19}$/.test(value),
      'Enter a valid phone number, or leave it blank.',
    ),
  city: z.string().trim().min(1, 'City is required.').max(60),
  intro: z.string().trim().max(280, 'Keep it under 280 characters.'),
  avatarUrl: z.string().optional(),
});
export type OnboardingStep1Values = z.infer<typeof onboardingStep1Schema>;

export const onboardingStep2Schema = z.object({
  intentions: z
    .array(z.enum(INTENTION_KEYS))
    .min(1, 'Choose at least one.'),
});
export type OnboardingStep2Values = z.infer<typeof onboardingStep2Schema>;

const optionalBudgetText = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^\d{1,9}$/.test(value),
    'Enter whole rupees (digits only), or leave blank.',
  );

export const onboardingStep3Schema = z
  .object({
    preferredCity: z.string().trim().max(60),
    preferredLocality: z.string().trim().max(80),
    budgetMinText: optionalBudgetText,
    budgetMaxText: optionalBudgetText,
    moveInPeriod: z.enum(MOVE_IN_PERIOD_KEYS),
    accommodationType: z.enum(ACCOMMODATION_TYPE_KEYS),
  })
  .refine(
    (values) => {
      if (values.budgetMinText === '' || values.budgetMaxText === '') return true;
      return Number(values.budgetMinText) <= Number(values.budgetMaxText);
    },
    {
      message: 'Minimum budget cannot be more than maximum budget.',
      path: ['budgetMaxText'],
    },
  );
export type OnboardingStep3Values = z.infer<typeof onboardingStep3Schema>;

export const editProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^[+\d][\d\s-]{7,19}$/.test(value),
      'Enter a valid phone number, or leave it blank.',
    ),
  city: z.string().trim().min(1, 'City is required.').max(60),
  intro: z.string().trim().max(280, 'Keep it under 280 characters.'),
});
export type EditProfileFormValues = z.infer<typeof editProfileSchema>;

/** Parses a budget text field to a number, or null when blank/invalid. */
export function parseBudgetText(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}
