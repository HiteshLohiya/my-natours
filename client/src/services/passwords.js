export function passwords(form) {
  const password = form.get('password');
  const passwordConfirm = form.get('passwordConfirm');
  if (password !== passwordConfirm) throw new Error('The new passwords must match.');
  return { password, passwordConfirm };
}
