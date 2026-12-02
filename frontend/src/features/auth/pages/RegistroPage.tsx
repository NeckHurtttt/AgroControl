import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { ApiError, apiFetch } from '../../../api/apiClient';
import Button from '../../../components/ui/Button';
import { useAuth } from '../context/useAuth';

// Alta sola: empresa + administrador + 30 días gratis. Después entra directo.
export default function RegistroPage() {
  const { sesion, iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ empresa: '', nombre: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (sesion) return <Navigate to="/" replace />;

  const campo = (clave: keyof typeof form) => ({
    value: form[clave],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value }),
  });

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errores: Record<string, string> = {};
    if (!form.empresa.trim()) errores.empresa = 'Escriba el nombre de su empresa o estancia.';
    if (!form.nombre.trim()) errores.nombre = 'Escriba su nombre.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errores.email = 'Escriba un correo válido.';
    if (form.password.length < 8) errores.password = 'Use al menos 8 caracteres.';
    setErrors(errores);
    if (Object.keys(errores).length > 0) return;
    try {
      setEnviando(true);
      setError('');
      await apiFetch('/registro', { method: 'POST', body: JSON.stringify({ ...form, email: form.email.trim() }) });
      await iniciarSesion(form.email.trim(), form.password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.campos);
      setError(err instanceof Error ? err.message : 'No se pudo crear la cuenta');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={enviar} noValidate>
        <div className="sidebar__brand login-card__brand">
          <span className="sidebar__brand-mark">S</span>
          <div>
            <strong>AgroControl</strong>
            <small>Gestión agrícola</small>
          </div>
        </div>
        <h1>Pruébelo gratis 30 días</h1>
        <p className="muted">Sin tarjeta. Ya trae cultivos e insumos comunes de Santa Cruz cargados.</p>
        <label>
          Empresa o estancia
          <input autoComplete="organization" {...campo('empresa')} maxLength={120} />
          {errors.empresa && <small className="field-error">{errors.empresa}</small>}
        </label>
        <label>
          Su nombre
          <input autoComplete="name" {...campo('nombre')} maxLength={100} />
          {errors.nombre && <small className="field-error">{errors.nombre}</small>}
        </label>
        <label>
          Correo
          <input type="email" autoComplete="email" {...campo('email')} maxLength={150} />
          {errors.email && <small className="field-error">{errors.email}</small>}
        </label>
        <label>
          Contraseña
          <input type="password" autoComplete="new-password" {...campo('password')} maxLength={72} />
          {errors.password && <small className="field-error">{errors.password}</small>}
        </label>
        {error && <div className="form-error">{error}</div>}
        <Button type="submit" disabled={enviando}>{enviando ? 'Creando cuenta...' : 'Crear cuenta'}</Button>
        <p className="muted">¿Ya tiene cuenta? <Link to="/login">Iniciar sesión</Link></p>
      </form>
    </div>
  );
}
