import axios from 'axios';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../shared/auth/AuthContext';
import { Icon } from '../../shared/ui/Icon';

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'Acceso · Rapitrans OT';
    usernameRef.current?.focus();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(username, password);
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';
      navigate(from, { replace: true });
    } catch (error) {
      if (axios.isAxiosError(error) && !error.response) {
        setError('No se puede conectar con el servidor. Comprueba que el backend esté iniciado.');
      } else if (axios.isAxiosError(error) && error.response?.status === 401) {
        setError('Usuario o contraseña incorrectos. Recuerda que la contraseña distingue mayúsculas.');
      } else {
        setError('No se pudo iniciar sesión. Inténtalo nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-ambient login-ambient-one" aria-hidden="true" />
      <div className="login-ambient login-ambient-two" aria-hidden="true" />
      <section className="login-shell" aria-label="Acceso a Rapitrans OT">
        <div className="login-hero">
          <div className="login-brand">
            <span className="login-brand-mark" aria-hidden="true"><span>R</span></span>
            <span className="login-brand-name">Rapitrans <strong>OT</strong></span>
          </div>
          <div className="login-hero-content">
            <p className="login-kicker">Gestión operativa inteligente</p>
            <h1>Todo el taller, bajo control.</h1>
            <p className="login-hero-copy">Órdenes de trabajo, inventario, costos y facturación conectados en una sola plataforma.</p>
            <div className="login-flow" aria-label="Flujo de gestión">
              <div className="login-flow-step"><span>01</span><strong>Recibir</strong><small>Registrar el vehículo</small></div>
              <div className="login-flow-line" aria-hidden="true" />
              <div className="login-flow-step"><span>02</span><strong>Gestionar</strong><small>Controlar la reparación</small></div>
              <div className="login-flow-line" aria-hidden="true" />
              <div className="login-flow-step"><span>03</span><strong>Entregar</strong><small>Cerrar con evidencia</small></div>
            </div>
          </div>
          <div className="login-hero-footer"><span className="login-status-dot" aria-hidden="true" /><span>Operación centralizada y trazable</span></div>
        </div>

        <div className="login-panel">
          <div className="login-panel-heading">
            <div className="login-panel-icon" aria-hidden="true"><Icon name="shield" size={22} strokeWidth={1.7} /></div>
            <p className="login-panel-eyebrow">Área segura</p>
            <h2 id="login-heading">Bienvenido a Rapitrans OT</h2>
            <p>Accede a tu espacio de trabajo para continuar.</p>
          </div>
          <form onSubmit={handleSubmit} action="/login" method="post" aria-labelledby="login-heading" className="login-form">
            <div className="login-field">
              <label htmlFor="username">Usuario</label>
              <div className="login-input-wrap">
                <Icon name="home" size={18} aria-hidden="true" />
                <input ref={usernameRef} id="username" name="username" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" required value={username} onChange={(event) => { setUsername(event.target.value); setError(''); }} />
              </div>
            </div>
            <div className="login-field">
              <label htmlFor="password">Contraseña</label>
              <div className="login-input-wrap">
                <Icon name="shield" size={18} aria-hidden="true" />
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" enterKeyHint="done" required value={password} onChange={(event) => { setPassword(event.target.value); setError(''); }} />
                <button type="button" className="login-password-toggle" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'Ocultar' : 'Mostrar'}</button>
              </div>
            </div>
            {error && <p role="alert" aria-live="assertive" className="login-error"><Icon name="help" size={17} aria-hidden="true" />{error}</p>}
            <button type="submit" disabled={submitting} className="login-submit"><span>{submitting ? 'Verificando acceso…' : 'Acceder a la plataforma'}</span>{!submitting && <span aria-hidden="true">→</span>}</button>
          </form>
          <div className="login-security-note"><Icon name="shield" size={16} aria-hidden="true" /><span>Tu sesión está protegida y cada operación queda trazada.</span></div>
          <p className="login-version">Rapitrans OT · Plataforma de operaciones · v0.1</p>
        </div>
      </section>
    </main>
  );
}
