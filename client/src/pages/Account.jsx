import { useAuth } from '../context/useAuth';
import useAction from '../hooks/useAction';
import { Field, Notice, Submit } from '../components/FormControls';

import { passwords } from '../services/passwords';

export default function Account() {
  const { user, updateProfile, changePassword } = useAuth();
  const profile = useAction();
  const password = useAction();
  const busy = profile.busy || password.busy;
  function saveProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const photo = data.get('photo');
    profile.run(signal => {
      if (!data.get('name').trim()) throw new Error('Enter your name.');
      if (photo.size > 3 * 1024 * 1024) throw new Error('Choose a photo of 3 MiB or smaller.');
      if (!photo.name) data.delete('photo');
      return updateProfile(data, signal);
    }, 'Profile saved.', saved => {
      form.elements.name.value = saved.name;
      form.elements.email.value = saved.email;
      form.elements.photo.value = '';
    });
  }
  function savePassword(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    password.run(signal => changePassword({ ...passwords(data), passwordCurrent: data.get('passwordCurrent') }, signal),
      'Password changed.', () => form.reset());
  }
  return <div className="mx-auto w-full max-w-2xl px-4 py-12 space-y-6">
    <h1 className="text-3xl font-extrabold">My account</h1>
    <form className="form-card" aria-label="Profile" onSubmit={saveProfile}>
      <h2 className="text-xl font-bold">Profile</h2>
      <img src={'/img/users/' + (user.photo || 'default.jpg')} alt="Current profile photo" className="h-16 w-16 rounded-full object-cover" />
      <Field label="Full name" name="name" required autoComplete="name" defaultValue={user.name} />
      <Field label="Email address" name="email" type="email" required autoComplete="email" defaultValue={user.email} />
      <Field label="Profile photo (JPEG, PNG or WebP, up to 3 MiB)" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
      <Submit busy={busy}>Save profile</Submit><Notice action={profile} />
    </form>
    <form className="form-card" aria-label="Change password" onSubmit={savePassword}>
      <h2 className="text-xl font-bold">Change password</h2>
      <p className="text-sm text-slate-600">New passwords allow at most 72 UTF-8 bytes. Unicode characters may use multiple bytes.</p>
      <Field label="Current password" name="passwordCurrent" type="password" required autoComplete="current-password" />
      <Field label="New password (at least 8 characters)" name="password" type="password" minLength={8} required autoComplete="new-password" />
      <Field label="Confirm new password" name="passwordConfirm" type="password" minLength={8} required autoComplete="new-password" />
      <Submit busy={busy}>Change password</Submit><Notice action={password} />
    </form>
  </div>;
}
