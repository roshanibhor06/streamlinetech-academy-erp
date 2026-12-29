import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Building2,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  LogIn,
  ShieldCheck,
  Smartphone,
  Mail,
  RefreshCw,
  Copy,
  QrCode,
} from 'lucide-react';
import { ROLES, BRANCH_LIST } from '../../data/mockData';
import { setAuthToken } from '../../utils/apiClient';
import {
  getOrCreateTotpSecret,
  buildOtpAuthUri,
  verifyTotpCode,
  isTotpEnrolled,
  markTotpEnrolled,
  resetTotpSetup,
  requestEmailOtp,
  verifyEmailOtp,
  isDeviceTrustedFor2FA,
  trustDeviceFor2FA,
  clearTrustedDeviceFor2FA,
} from '../../utils/twoFactor';

function GoogleLogo({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return email;
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
}

export default function AuthPage({
  registeredUsers,
  onRegisterUser,
  onLoginSuccess,
  onGoogleLoginSuccess,
}) {
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [showPassword, setShowPassword] = useState(false);

  // Login Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRole, setLoginRole] = useState('Super Admin');
  const [rememberMe, setRememberMe] = useState(true);

  // Register Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regBranch, setRegBranch] = useState('Pune');
  const [regRole, setRegRole] = useState('Student');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regEnable2FA, setRegEnable2FA] = useState(true);
  const [reg2FAMethod, setReg2FAMethod] = useState('Authenticator App');

  // Two-Factor Authentication (2FA) State
  const [pending2FA, setPending2FA] = useState(null); // { user, isGoogle }
  const [twoFAMethod, setTwoFAMethod] = useState('Authenticator App'); // 'Authenticator App' | 'Email OTP'
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [totpSecret, setTotpSecret] = useState('');
  const [totpQrDataUrl, setTotpQrDataUrl] = useState('');
  const [totpEnrolled, setTotpEnrolled] = useState(false);
  const [showTotpSetupQr, setShowTotpSetupQr] = useState(false);
  const [emailOtpStatus, setEmailOtpStatus] = useState('idle'); // 'idle' | 'sending' | 'sent' | 'error'
  const [emailOtpDetailMsg, setEmailOtpDetailMsg] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [trustDevice30Days, setTrustDevice30Days] = useState(true);

  const otpInputRefs = useRef([]);
  const emailJsFallbackCodeRef = useRef('');
  const processedOAuthHashRef = useRef(false);

  // Feedback Messages
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Countdown timer for Resend Email OTP button
  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  // Generate QR code image whenever TOTP setup is needed
  const prepareTotpForUser = async (email, forceShowQr = false) => {
    const secret = getOrCreateTotpSecret(email);
    const enrolled = isTotpEnrolled(email);
    setTotpSecret(secret);
    setTotpEnrolled(enrolled);
    setShowTotpSetupQr(forceShowQr || !enrolled);

    if (forceShowQr || !enrolled) {
      try {
        const uri = buildOtpAuthUri(email, secret);
        const dataUrl = await QRCode.toDataURL(uri, {
          width: 180,
          margin: 1,
          color: { dark: '#142B4A', light: '#FFFFFF' },
        });
        setTotpQrDataUrl(dataUrl);
      } catch {
        setTotpQrDataUrl('');
      }
    }
  };

  // Send real 6-digit OTP to user's email address via Express/Nodemailer (or EmailJS)
  const dispatchRealEmailOtp = async (user) => {
    emailJsFallbackCodeRef.current = '';
    setEmailOtpStatus('sending');
    setEmailOtpDetailMsg('');
    setErrorMsg('');
    setSuccessMsg('');

    const result = await requestEmailOtp({
      toEmail: user.email,
      toName: user.name,
    });

    if (result.sent) {
      if (result.fallbackCode) {
        emailJsFallbackCodeRef.current = result.fallbackCode;
      }
      setEmailOtpStatus('sent');
      setResendTimer(30);
    } else {
      setEmailOtpStatus('error');
      setEmailOtpDetailMsg(result.error || 'Could not send Email OTP.');
    }
  };

  // Initiate 2FA challenge unless user disabled 2FA or this browser is already trusted (30 days)
  const startTwoFactorOrComplete = async (userObj, isGoogle = false) => {
    if (userObj.twoFactorEnabled === false || isDeviceTrustedFor2FA(userObj.email)) {
      const finalUser = { ...userObj, twoFactorVerified: true };
      if (isGoogle) onGoogleLoginSuccess(finalUser);
      else onLoginSuccess(finalUser);
      return;
    }

    const preferredMethod = userObj.twoFactorMethod || 'Authenticator App';
    setPending2FA({ user: userObj, isGoogle });
    setTwoFAMethod(preferredMethod);
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg('');
    setSuccessMsg('');
    setEmailOtpStatus('idle');
    setEmailOtpDetailMsg('');

    await prepareTotpForUser(userObj.email);
    if (preferredMethod === 'Email OTP') {
      await dispatchRealEmailOtp(userObj);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const normalizedEmail = loginEmail.trim().toLowerCase();

    // Try Python FastAPI + MySQL login first
    try {
      const apiRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password: loginPassword }),
      });
      if (apiRes.ok) {
        const data = await apiRes.json();
        if (data?.ok && data?.token && data?.user) {
          setAuthToken(data.token, rememberMe);
          const apiUser = data.user;
          await startTwoFactorOrComplete(
            {
              ...apiUser,
              branch:
                apiUser.primary_branch_id === 2
                  ? 'Nashik'
                  : apiUser.primary_branch_id === 3
                  ? 'Bangalore'
                  : apiUser.primary_branch_id === 1
                  ? 'Pune'
                  : 'All Branches',
              rememberMe,
            },
            false
          );
          return;
        }
      } else if (apiRes.status === 401) {
        // Fall through to local demo users if matching local seed; otherwise show error
      }
    } catch {
      // Backend offline — fall back to local registeredUsers
    }

    const matchedUser = registeredUsers.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );

    if (!matchedUser) {
      setErrorMsg(
        'No account found for this email. New users must register first before signing in.'
      );
      return;
    }

    if (matchedUser.provider === 'Google' && !matchedUser.password) {
      setErrorMsg(
        'This account is linked with Google. Please use "Continue with Google" to sign in.'
      );
      return;
    }

    if (matchedUser.password !== loginPassword) {
      setErrorMsg('Incorrect password. Please check your credentials and try again.');
      return;
    }

    setAuthToken('');
    await startTwoFactorOrComplete(
      {
        ...matchedUser,
        role: loginRole || matchedUser.role,
        rememberMe,
      },
      false
    );
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const normalizedEmail = regEmail.trim().toLowerCase();
    if (!regName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!normalizedEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    const alreadyExists = registeredUsers.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (alreadyExists) {
      setErrorMsg('An account with this email already exists. Please sign in instead.');
      return;
    }

    // Persist new user into Python FastAPI + MySQL backend when available
    try {
      const apiRes = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: normalizedEmail,
          password: regPassword,
          role: regRole,
          branch:
            regRole === 'Super Admin' || regRole === 'Accountant'
              ? 'Pune'
              : regBranch,
        }),
      });
      if (apiRes.status === 409 || apiRes.status === 400) {
        const errData = await apiRes.json().catch(() => ({}));
        setErrorMsg(errData?.detail || 'Registration failed. Please check your details.');
        return;
      }
      if (apiRes.ok) {
        const regData = await apiRes.json();
        if (regData?.token) {
          setAuthToken(regData.token, rememberMe);
        }
      }
    } catch {
      // Backend offline — fall back to local registration store
    }

    const newUser = {
      id: `USR-${10 + registeredUsers.length}`,
      name: regName.trim(),
      email: normalizedEmail,
      password: regPassword,
      role: regRole,
      branch:
        regRole === 'Super Admin' || regRole === 'Accountant'
          ? 'All Branches'
          : regBranch,
      provider: 'Email',
      twoFactorEnabled: regEnable2FA,
      twoFactorMethod: reg2FAMethod,
    };

    onRegisterUser(newUser);

    setLoginEmail(newUser.email);
    setLoginPassword('');
    setLoginRole(newUser.role);
    setRegName('');
    setRegEmail('');
    setRegPassword('');
    setRegConfirmPassword('');
    setAuthMode('login');
    setSuccessMsg(
      `Account created for ${newUser.name}. Please sign in with your password.`
    );
  };

  // Handle OAuth 2.0 redirect callback from accounts.google.com (#access_token=...)
  useEffect(() => {
    if (processedOAuthHashRef.current) return;
    const hash = window.location.hash;
    if (!hash || !hash.includes('access_token=')) return;

    processedOAuthHashRef.current = true;
    const params = new URLSearchParams(hash.slice(1));
    const accessToken = params.get('access_token');
    const oauthError = params.get('error');

    window.history.replaceState(null, '', window.location.pathname + window.location.search);

    if (oauthError || !accessToken) {
      setErrorMsg('Google sign-in was cancelled or failed. Please try again.');
      return;
    }

    const savedRole = sessionStorage.getItem('pending_google_role') || 'Super Admin';
    sessionStorage.removeItem('pending_google_role');
    setIsGoogleLoading(true);

    fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((res) => res.json())
      .then(async (profile) => {
        setIsGoogleLoading(false);
        if (!profile?.email) {
          setErrorMsg('Could not retrieve your Google account email.');
          return;
        }
        const existingUser = registeredUsers.find(
          (u) => u.email.toLowerCase() === profile.email.toLowerCase()
        );
        await startTwoFactorOrComplete(
          {
            id: existingUser?.id || `GOOG-${profile.sub || Date.now()}`,
            name: profile.name || profile.email.split('@')[0],
            email: profile.email,
            picture: profile.picture || null,
            role: savedRole,
            branch:
              savedRole === 'Super Admin' ||
              savedRole === 'Accountant' ||
              savedRole === 'Industry / Company'
                ? 'All Branches'
                : 'Pune',
            provider: 'Google',
            twoFactorEnabled: existingUser?.twoFactorEnabled ?? true,
            twoFactorMethod: existingUser?.twoFactorMethod || 'Authenticator App',
          },
          true
        );
      })
      .catch(() => {
        setIsGoogleLoading(false);
        setErrorMsg('Failed to fetch Google profile details.');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redirect directly to Google's official "Choose an account" OAuth screen (accounts.google.com)
  const handleContinueWithGoogleClick = () => {
    setErrorMsg('');
    setSuccessMsg('');

    const activeClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    if (!activeClientId) {
      setErrorMsg(
        'Missing VITE_GOOGLE_CLIENT_ID in .env. Add your Google Cloud Web OAuth Client ID to .env and restart npm run dev.'
      );
      return;
    }

    const selectedRole = authMode === 'register' ? regRole : loginRole;
    sessionStorage.setItem('pending_google_role', selectedRole);
    setIsGoogleLoading(true);

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', activeClientId);
    authUrl.searchParams.set('redirect_uri', window.location.origin);
    authUrl.searchParams.set('response_type', 'token');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('prompt', 'select_account');

    window.location.assign(authUrl.toString());
  };

  // 2FA OTP Input Handlers
  const handleOtpChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setErrorMsg('');

    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    setOtpDigits(next);
    const focusIdx = Math.min(5, pasted.length);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleSwitch2FAMethod = async (method) => {
    setTwoFAMethod(method);
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg('');
    setSuccessMsg('');

    if (method === 'Authenticator App' && pending2FA?.user?.email) {
      await prepareTotpForUser(pending2FA.user.email);
    } else if (method === 'Email OTP' && pending2FA?.user) {
      await dispatchRealEmailOtp(pending2FA.user);
    }
  };

  const handleRelinkAuthenticator = async () => {
    if (!pending2FA?.user?.email) return;
    resetTotpSetup(pending2FA.user.email);
    clearTrustedDeviceFor2FA(pending2FA.user.email);
    await prepareTotpForUser(pending2FA.user.email, true);
    setOtpDigits(['', '', '', '', '', '']);
    setErrorMsg('');
    setSuccessMsg('Generated a new Authenticator secret. Scan the QR code with your app.');
  };

  const handleCopySecret = async () => {
    if (!totpSecret) return;
    try {
      await navigator.clipboard.writeText(totpSecret);
      setSuccessMsg('Setup key copied to clipboard.');
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleVerify2FA = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (isVerifying || !pending2FA?.user) return;

    setErrorMsg('');
    const enteredCode = otpDigits.join('').trim();
    if (enteredCode.length < 6) {
      setErrorMsg('Please enter all 6 digits of your verification code.');
      return;
    }

    setIsVerifying(true);
    try {
      let isValid = false;
      let failureMessage = '';

      if (twoFAMethod === 'Authenticator App') {
        const activeSecret =
          totpSecret || getOrCreateTotpSecret(pending2FA.user.email);
        isValid = verifyTotpCode(activeSecret, enteredCode);
        if (isValid) {
          markTotpEnrolled(pending2FA.user.email);
        } else {
          failureMessage =
            'Code does not match your linked Authenticator App. If you have not scanned the QR for this account yet, click "Show QR" and scan it in Google/Microsoft Authenticator.';
        }
      } else {
        const check = await verifyEmailOtp({
          email: pending2FA.user.email,
          code: enteredCode,
          fallbackCode: emailJsFallbackCodeRef.current,
        });
        isValid = check.ok;
        failureMessage =
          check.error || 'Invalid or expired Email OTP code. Check your inbox and try again.';
      }

      if (!isValid) {
        setErrorMsg(failureMessage);
        return;
      }

      if (trustDevice30Days) {
        trustDeviceFor2FA(pending2FA.user.email, 30);
      } else {
        clearTrustedDeviceFor2FA(pending2FA.user.email);
      }

      const verifiedUser = {
        ...pending2FA.user,
        twoFactorVerified: true,
        twoFactorMethod: twoFAMethod,
      };

      if (pending2FA.isGoogle) {
        onGoogleLoginSuccess(verifiedUser);
      } else {
        onLoginSuccess(verifiedUser);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Verification failed. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      {/* Left Brand Hero Panel (Navy #142B4A) */}
      <div className="relative flex flex-col justify-between bg-[#142B4A] px-8 py-10 text-white lg:w-[46%] lg:px-14 lg:py-12 overflow-hidden">
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3478C8] text-white shadow-md">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold tracking-wide text-white">
              Streamline Tech Erp
            </p>
            <p className="text-[11px] uppercase tracking-widest text-[#8EC5F5]">
              Academy Finance Portal
            </p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8EC5F5]">
            LEARN • MANAGE • GROW
          </p>
          <h1 className="mt-4 text-4xl font-bold leading-tight text-white sm:text-5xl">
            One platform.
            <br />
            Every learning
            <br />
            journey.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-slate-300">
            Bring branches, trainers, students, and industry partners together in
            one intelligent finance workspace.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap gap-8 border-t border-white/15 pt-6">
          <div>
            <p className="text-2xl font-bold text-white">3</p>
            <p className="text-xs text-[#8EC5F5]">Branches</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-white">2.4K</p>
            <p className="text-xs text-[#8EC5F5]">Learners</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-white">94%</p>
            <p className="text-xs text-[#8EC5F5]">Placements</p>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex flex-1 flex-col justify-center bg-white px-6 py-10 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          {pending2FA ? (
            /* STEP 2: TWO-FACTOR AUTHENTICATION */
            <div>
              <button
                type="button"
                onClick={() => {
                  setPending2FA(null);
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3478C8] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>

              <div className="flex items-center gap-3 mb-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8EC5F5]/30 text-[#3478C8]">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#3478C8]">
                    2-STEP VERIFICATION
                  </p>
                  <h2 className="text-xl font-bold text-[#142B4A]">
                    Two-Factor Authentication
                  </h2>
                </div>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Verify your identity for{' '}
                <span className="font-semibold text-[#142B4A]">
                  {maskEmail(pending2FA.user.email)}
                </span>{' '}
                ({pending2FA.user.role}).
              </p>

              {/* 2FA Method Selector */}
              <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[#F3F6FB] p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => handleSwitch2FAMethod('Authenticator App')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                    twoFAMethod === 'Authenticator App'
                      ? 'bg-[#142B4A] text-white shadow-xs'
                      : 'text-[#142B4A] hover:bg-[#8EC5F5]/20'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Authenticator App
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitch2FAMethod('Email OTP')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                    twoFAMethod === 'Email OTP'
                      ? 'bg-[#142B4A] text-white shadow-xs'
                      : 'text-[#142B4A] hover:bg-[#8EC5F5]/20'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Email OTP
                </button>
              </div>

              {/* Method-Specific Instructions */}
              {twoFAMethod === 'Authenticator App' ? (
                <div className="mt-4 rounded-xl border border-slate-200 bg-[#F3F6FB] p-4">
                  {showTotpSetupQr && totpQrDataUrl ? (
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <img
                        src={totpQrDataUrl}
                        alt="Scan QR code in Authenticator App"
                        className="h-32 w-32 rounded-xl border border-slate-200 bg-white p-1.5 shrink-0"
                      />
                      <div className="space-y-2 text-xs">
                        <p className="font-bold text-[#142B4A] flex items-center gap-1.5">
                          <QrCode className="h-4 w-4 text-[#3478C8]" />
                          Link your Authenticator App
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                          Scan this QR code in{' '}
                          <strong>Google Authenticator</strong>,{' '}
                          <strong>Microsoft Authenticator</strong>, or{' '}
                          <strong>Authy</strong>, then enter the 6-digit code from
                          your app below.
                        </p>
                        <div className="flex items-center gap-1.5">
                          <code className="rounded bg-white px-2 py-1 font-mono text-[11px] font-bold text-[#142B4A] border border-slate-200">
                            {totpSecret}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopySecret}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-[#3478C8] hover:bg-[#8EC5F5]/20"
                            title="Copy setup key"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <p className="text-slate-700">
                        Open your <strong>Authenticator App</strong> and enter the
                        live 6-digit code for <strong>StreamlineTechERP</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => prepareTotpForUser(pending2FA.user.email, true)}
                        className="shrink-0 font-semibold text-[#3478C8] hover:underline"
                      >
                        Show QR
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-slate-200 bg-[#F3F6FB] p-3.5 text-xs text-slate-700">
                  {emailOtpStatus === 'sending' && (
                    <p>Sending 6-digit OTP to {pending2FA.user.email}...</p>
                  )}
                  {emailOtpStatus === 'sent' && (
                    <p>
                      We sent a 6-digit OTP to{' '}
                      <strong className="text-[#142B4A]">
                        {pending2FA.user.email}
                      </strong>
                      . Enter the code from your inbox below.
                    </p>
                  )}
                  {emailOtpStatus === 'error' && (
                    <p className="text-amber-900">
                      {emailOtpDetailMsg ||
                        'Could not send Email OTP. Configure SMTP_USER and SMTP_PASS in .env and restart npm run dev.'}
                    </p>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  <p className="font-medium">{errorMsg}</p>
                </div>
              )}

              {successMsg && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  <p className="font-medium">{successMsg}</p>
                </div>
              )}

              <form onSubmit={handleVerify2FA} className="mt-5 space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-2">
                    Enter 6-digit verification code
                  </label>
                  <div className="grid grid-cols-6 gap-2" onPaste={handleOtpPaste}>
                    {otpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        aria-label={`Verification code digit ${idx + 1}`}
                        className="h-12 w-full rounded-xl border border-slate-300 bg-[#F3F6FB] text-center text-lg font-bold text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#8EC5F5]"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={trustDevice30Days}
                      onChange={(e) => setTrustDevice30Days(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#3478C8]"
                    />
                    <span>Trust this device for 30 days</span>
                  </label>

                  {twoFAMethod === 'Email OTP' ? (
                    <button
                      type="button"
                      disabled={resendTimer > 0 || emailOtpStatus === 'sending'}
                      onClick={() => dispatchRealEmailOtp(pending2FA.user)}
                      className="inline-flex items-center gap-1 font-semibold text-[#3478C8] hover:underline disabled:text-slate-400 disabled:no-underline"
                    >
                      <RefreshCw className="h-3 w-3" />
                      {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                    </button>
                  ) : (
                    totpEnrolled && (
                      <button
                        type="button"
                        onClick={handleRelinkAuthenticator}
                        className="font-semibold text-[#3478C8] hover:underline"
                      >
                        Reset Authenticator
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleVerify2FA}
                  disabled={isVerifying}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3478C8] px-4 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#142B4A] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {isVerifying ? 'Verifying...' : 'Verify & Continue to Dashboard'}
                  </span>
                </button>
              </form>
            </div>
          ) : (
            /* STEP 1: SIGN IN / REGISTER SCREEN */
            <>
              <div className="mb-6 inline-flex rounded-xl bg-[#F3F6FB] p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setErrorMsg('');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    authMode === 'login'
                      ? 'bg-[#142B4A] text-white shadow-sm'
                      : 'text-[#142B4A] hover:bg-[#8EC5F5]/25'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    authMode === 'register'
                      ? 'bg-[#142B4A] text-white shadow-sm'
                      : 'text-[#142B4A] hover:bg-[#8EC5F5]/25'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  New User? Register
                </button>
              </div>

              <p className="text-xs font-bold uppercase tracking-widest text-[#3478C8]">
                {authMode === 'login' ? 'WELCOME BACK' : 'CREATE ACCOUNT'}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#142B4A] sm:text-3xl">
                {authMode === 'login'
                  ? 'Sign in to your workspace'
                  : 'Register to continue'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                {authMode === 'login'
                  ? 'Enter your credentials and verify via 2FA.'
                  : 'New users must register first, then sign in.'}
              </p>

              {/* Status Banners */}
              {errorMsg && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  <div>
                    <p className="font-medium">{errorMsg}</p>
                    {authMode === 'login' && errorMsg.includes('register first') && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegEmail(loginEmail);
                          setRegRole(loginRole);
                          setAuthMode('register');
                          setErrorMsg('');
                        }}
                        className="mt-1 font-bold text-[#3478C8] underline"
                      >
                        Register this email now →
                      </button>
                    )}
                  </div>
                </div>
              )}

              {successMsg && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  <p className="font-medium">{successMsg}</p>
                </div>
              )}

              {/* LOGIN FORM */}
              {authMode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#142B4A] mb-1.5">
                      Email address
                    </label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@apexacademy.edu"
                      className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3.5 py-2.5 text-sm text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#142B4A] mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3.5 py-2.5 pr-10 text-sm text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#142B4A]"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#3478C8]"
                      />
                      <span>Remember me</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowForgotHint((prev) => !prev)}
                      className="font-semibold text-[#3478C8] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {showForgotHint && (
                    <div className="rounded-xl bg-[#8EC5F5]/20 border border-[#8EC5F5] p-3 text-xs text-[#142B4A]">
                      Seeded demo accounts (e.g. <code>admin@apexacademy.edu</code>) use
                      password <code>password123</code>.
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#142B4A] mb-1.5">
                      Access role
                    </label>
                    <select
                      value={loginRole}
                      onChange={(e) => setLoginRole(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-[#142B4A] focus:border-[#3478C8] focus:outline-none"
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3478C8] px-4 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#142B4A] transition-colors"
                  >
                    <span>Continue to verification</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                /* REGISTER FORM */
                <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                      Full Name / Organization Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Enter full name"
                      className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3.5 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                      Email address
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3.5 py-2 text-sm text-[#142B4A] focus:border-[#3478C8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                        Access role
                      </label>
                      <select
                        value={regRole}
                        onChange={(e) => setRegRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142B4A]"
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                        Branch
                      </label>
                      <select
                        value={regBranch}
                        onChange={(e) => setRegBranch(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142B4A]"
                      >
                        {BRANCH_LIST.map((branch) => (
                          <option key={branch} value={branch}>
                            {branch}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                        Confirm Password
                      </label>
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full rounded-xl border border-slate-200 bg-[#F3F6FB] px-3 py-2 text-sm text-[#142B4A]"
                      />
                    </div>
                  </div>

                  {/* 2FA Enrollment Option on Registration */}
                  <div className="rounded-xl border border-slate-200 bg-[#F3F6FB] p-3 space-y-2">
                    <label className="flex items-center justify-between text-xs font-semibold text-[#142B4A] cursor-pointer">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#3478C8]" />
                        Enable Two-Factor Authentication (2FA)
                      </span>
                      <input
                        type="checkbox"
                        checked={regEnable2FA}
                        onChange={(e) => setRegEnable2FA(e.target.checked)}
                        className="h-4 w-4 accent-[#3478C8]"
                      />
                    </label>
                    {regEnable2FA && (
                      <select
                        value={reg2FAMethod}
                        onChange={(e) => setReg2FAMethod(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#142B4A]"
                      >
                        <option value="Authenticator App">
                          Method: Authenticator App (Google / Microsoft)
                        </option>
                        <option value="Email OTP">Method: 6-Digit Email OTP</option>
                      </select>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3478C8] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-[#142B4A] transition-colors"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Register & Proceed to Login</span>
                  </button>
                </form>
              )}

              {/* Divider + Real Google OAuth Sign-In */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  or
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={isGoogleLoading}
                onClick={handleContinueWithGoogleClick}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#142B4A] shadow-xs hover:bg-[#F3F6FB] disabled:opacity-60 transition-colors"
              >
                <GoogleLogo className="h-4 w-4" />
                <span>
                  {isGoogleLoading ? 'Opening Google Sign-In...' : 'Continue with Google'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
