export function validateNewPassword(password) {
  if (new TextEncoder().encode(password).length > 72) {
    throw new Error('New passwords must contain at most 72 UTF-8 bytes. Unicode characters may use multiple bytes.');
  }
}

export function passwords(form) {
  const password = form.get('password');
  const passwordConfirm = form.get('passwordConfirm');
  if (password !== passwordConfirm) throw new Error('The new passwords must match.');
  validateNewPassword(password);
  return { password, passwordConfirm };
}
