export const ERROR_MESSAGES = {
  // 401: authentication
  UNAUTHENTICATED: 'Please sign in to continue.',
  INVALID_CREDENTIALS: 'Incorrect username or password. Please try again.',
  INVALID_PASSWORD: 'The password you entered is incorrect.',
  SESSION_EXPIRED: 'Your session has expired. Please sign in again.',
  INVALID_TOKEN: 'Your session is no longer valid. Please sign in again.',

  // 403: authorization and account state
  FORBIDDEN: "You don't have permission to do this. Contact your administrator if you need access.",
  EMAIL_VERIFICATION_REQUIRED: 'Email verification is required.',
  EMAIL_VERIFICATION_MESSAGE: 'Please verify your email address before signing in. Check your inbox for the verification link.',

  // 404
  NOT_FOUND: "We couldn't find what you were looking for. It may have been moved or deleted.",

  // 409
  CONFLICT: 'The requested action cannot be performed',
  EMAIL_ALREADY_VERIFIED: 'Your email is already verified.',

  // 422: validation and business rules
  VALIDATION_FAILED: 'Please fix the highlighted fields.',
  VERIFICATION_CODE_INVALID: 'This verification code is invalid or has expired. Please request a new one.',
  NO_CHANGES: "You haven't made any changes. Update at least one field before saving.",
} as const;