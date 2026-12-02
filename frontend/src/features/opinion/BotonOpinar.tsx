import { Lightbulb, MessageSquareHeart, ThumbsUp, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { apiFetch } from '../../api/apiClient';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

const TIPOS = [
  { id: 'IDEA', nombre: 'Una idea', icono: Lightbulb, pista: '¿Qué le gustaría que haga la app?' },
  { id: 'PROBLEMA', nombre: 'Algo falla', icono: TriangleAlert, pista: '¿Qué estaba haciendo y qué pasó?' },
  { id: 'ME_GUSTA', nombre: 'Me gusta', icono: ThumbsUp, pista: '¿Qué le sirvió?' },
] as const;

// Botón del encabezado: el productor nos cuenta qué falta o qué falla, sin salir de la pantalla.
export default function BotonOpinar() {
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<(typeof TIPOS)[number]['id']>('IDEA');
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<'' | 'enviando' | 'listo' | 'error'>('');

  const cerrar = () => { setAbierto(false); setTexto(''); setEstado(''); setTipo('IDEA'); };
  const enviar = async () => {
    setEstado('enviando');
    try {
      await apiFetch('/comentarios', { method: 'POST', body: JSON.stringify({ tipo, texto: texto.trim(), pantalla: pathname.slice(0, 120) }) });
      setEstado('listo');
      setTexto('');
    } catch {
      setEstado('error');
    }
  };
  const actual = TIPOS.find((t) => t.id === tipo)!;

  return (
    <>
      <button type="button" className="topbar__icono boton-opinar" onClick={() => setAbierto(true)} title="Opinar" aria-label="Opinar sobre la app">
        <MessageSquareHeart size={18} aria-hidden />
      </button>
      <Modal open={abierto} title="Cuéntenos" onClose={cerrar}>
        {estado === 'listo' ? (
          <div className="opinar">
            <p className="opinar__gracias">¡Gracias! Leemos cada comentario.</p>
            <Button onClick={cerrar}>Cerrar</Button>
          </div>
        ) : (
          <form className="opinar" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) void enviar(); }}>
            <div className="opinar__tipos" role="radiogroup" aria-label="Tipo de comentario">
              {TIPOS.map(({ id, nombre, icono: Icono }) => (
                <button key={id} type="button" role="radio" aria-checked={tipo === id}
                  className={`opinar__tipo${tipo === id ? ' opinar__tipo--activo' : ''}`} onClick={() => setTipo(id)}>
                  <Icono size={18} aria-hidden />{nombre}
                </button>
              ))}
            </div>
            <label>
              {actual.pista}
              <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} rows={5} required />
            </label>
            {estado === 'error' && <div className="form-error">No se pudo enviar. Revise la conexión e intente de nuevo.</div>}
            <div className="opinar__pie">
              <small className="muted">Se envía con su nombre y la pantalla donde está.</small>
              <Button type="submit" disabled={!texto.trim() || estado === 'enviando'}>{estado === 'enviando' ? 'Enviando...' : 'Enviar'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
