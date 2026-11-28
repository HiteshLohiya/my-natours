import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/useAuth';
import { Field, Notice, Submit } from '../components/FormControls';
import useAction from '../hooks/useAction';
import { passwords } from '../services/passwords';

export default function PasswordRecovery() {
  const { token } = useParams();
  const { resetPassword } = useAuth();
  const action = useAction();
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (token) {
      action.run(signal => resetPassword(token, passwords(data), signal), 'Password reset. You are signed in.');
    } else {
      action.run(signal => api.post('/users/forgotPassword', { email: data.get('email') }, { signal }),
        'If an account exists, reset instructions will be sent.');
    }
  }
  return <div className="mx-auto w-full max-w-lg px-4 py-16">
    <form className="form-card" onSubmit={submit}>
      <h1 className="text-2xl font-bold">{token ? 'Reset your password' : 'Forgot your password?'}</h1>
      {!action.success && <>
        {token ? <>
          <p className="text-sm text-slate-600">New passwords allow at most 72 UTF-8 bytes. Unicode characters may use multiple bytes.</p>
          <Field label="New password (at least 8 characters)" name="password" type="password" minLength={8} required autoComplete="new-password" />
          <Field label="Confirm new password" name="passwordConfirm" type="password" minLength={8} required autoComplete="new-password" />
        </> : <Field label="Email address" name="email" type="email" required autoComplete="email" />}
        <Submit busy={action.busy}>{token ? 'Reset password' : 'Send reset instructions'}</Submit>
      </>}
      <Notice action={action} />
      <Link to={token && action.success ? '/me' : '/login'} className="block text-emerald-800 underline">
        {token && action.success ? 'Go to my account' : 'Back to log in'}
      </Link>
    </form>
  </div>;
}
