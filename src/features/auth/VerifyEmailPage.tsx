import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { ApiError, getErrorMessage, checkEmailVerificationLink, verifyEmail } from '../../api';
import { paths } from '../../app/paths';
import { AuthLayout } from '../../components/common';
import { PasswordField } from './PasswordField';

/**
 * The page behind the link in the sign-up email. The address is confirmed by sending the password,
 * not by opening the page: mail programs and scanners open links on their own and would use it up.
 * The password shows that the owner of the address is also the one who signed up.
 */
export function VerifyEmailPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [linkOk, setLinkOk] = useState<boolean | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    checkEmailVerificationLink(token)
      .then((ok) => {
        if (!cancelled) setLinkOk(ok);
      })
      .catch(() => {
        if (!cancelled) setLinkOk(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const toSignIn = (
    <Link component={RouterLink} to={paths.signIn} underline="hover">
      Go to sign in
    </Link>
  );

  if (linkOk === undefined) return <AuthLayout title="Confirm your email">{null}</AuthLayout>;
  if (!linkOk) {
    return (
      <AuthLayout title="This link does not work" footer={toSignIn}>
        <Alert severity="warning">
          The link has expired or was already used. If your email is not confirmed yet, sign in and ask for a new message.
        </Alert>
      </AuthLayout>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (password === '') {
      setFieldError('Enter your password.');
      return;
    }
    setBusy(true);
    setError(null);
    setFieldError(undefined);
    verifyEmail(token, password)
      .then(() => navigate(paths.signIn, { replace: true, state: { notice: 'Your email address is confirmed. Sign in to continue.' } }))
      .catch((failure: unknown) => {
        if (failure instanceof ApiError && failure.field === 'password') setFieldError(failure.message);
        else setError(getErrorMessage(failure));
        setBusy(false);
      });
  };

  return (
    <AuthLayout title="Confirm your email" subtitle="Enter the password you chose when you signed up." footer={toSignIn}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldError !== undefined}
          helperText={fieldError}
        />
        <Link component={RouterLink} to={paths.forgotPassword} variant="body2" underline="hover" sx={{ alignSelf: 'flex-end' }}>
          Forgot password?
        </Link>
        <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ height: 44, fontWeight: 500 }}>
          {busy ? 'Confirming…' : 'Confirm my email'}
        </Button>
      </Box>
    </AuthLayout>
  );
}
