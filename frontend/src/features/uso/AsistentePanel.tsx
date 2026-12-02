import { useState, type FormEvent } from 'react';
import { apiFetch } from '../../api/apiClient';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';

const EJEMPLOS = ['¿Cuánto me costó la hectárea de soya?', '¿Qué insumos tengo que comprar antes de la siembra?',
  '¿Qué máquina gasta más diésel por hora?', '¿Cuánto debo y a quién?'];

// "Pregúntele a AgroControl": responde con los datos de esta empresa (los manda a Claude, de Anthropic).
export default function AsistentePanel() {
  const { datos: estado } = useCarga((signal) => apiFetch<{ disponible: boolean }>('/asistente', { signal }), null);
  const [pregunta, setPregunta] = useState('');
  const [historial, setHistorial] = useState<{ p: string; r: string }[]>([]);
  const [pensando, setPensando] = useState(false);
  const [error, setError] = useState('');
  if (!estado?.disponible) return null;

  const preguntar = async (e?: FormEvent, texto = pregunta) => {
    e?.preventDefault();
    if (!texto.trim()) return;
    setPensando(true); setError('');
    try {
      const r = await apiFetch<{ texto: string }>('/asistente', { method: 'POST', body: JSON.stringify({ pregunta: texto.trim() }) });
      setHistorial((h) => [{ p: texto.trim(), r: r.texto }, ...h].slice(0, 5));
      setPregunta('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo preguntar');
    } finally {
      setPensando(false);
    }
  };

  return (
    <div className="entity-form asistente">
      <h3 className="panel-title">💬 Pregúntele a AgroControl</h3>
      <form className="acciones" onSubmit={preguntar}>
        <input className="asistente__input" value={pregunta} maxLength={500} onChange={(e) => setPregunta(e.target.value)}
          placeholder="Ej.: ¿cuánto diésel gasté en soya este año?" aria-label="Pregunta" />
        <Button type="submit" disabled={pensando || !pregunta.trim()}>{pensando ? 'Pensando...' : 'Preguntar'}</Button>
      </form>
      {historial.length === 0 && (
        <div className="acciones">{EJEMPLOS.map((x) => <button key={x} type="button" className="chip" onClick={() => preguntar(undefined, x)} disabled={pensando}>{x}</button>)}</div>
      )}
      {error && <div className="form-error">{error}</div>}
      {historial.map((h, i) => (
        <div key={i} className="asistente__par">
          <strong>{h.p}</strong>
          <p>{h.r}</p>
        </div>
      ))}
      <small className="muted">Responde con los datos de su empresa; la pregunta y un resumen de esos datos se procesan con Claude (Anthropic).</small>
    </div>
  );
}
