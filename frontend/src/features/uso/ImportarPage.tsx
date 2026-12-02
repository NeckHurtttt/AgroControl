import { useState } from 'react';
import PageHeading from '../../components/common/PageHeading';
import Button from '../../components/ui/Button';
import { apiFetch } from '../../api/apiClient';
import { useAuth } from '../auth/context/useAuth';
import { leerPlanilla, numero, type Fila } from './planilla';

type Tipo = 'insumos' | 'parcelas';
const PLANTILLAS: Record<Tipo, { columnas: string[]; ejemplo: string[][]; ayuda: string }> = {
  insumos: {
    columnas: ['Nombre', 'Unidad', 'Categoría', 'Stock', 'Stock mínimo', 'Precio Bs', 'Código', 'Marca'],
    ejemplo: [['Glifosato 48%', 'L', 'Agroquímico', '200', '20', '38', '', ''], ['Urea 46%', 'kg', 'Fertilizante', '1500', '200', '4,8', '', '']],
    ayuda: 'Si el insumo ya existe (mismo nombre) se actualiza; el stock entra como saldo inicial con su precio.',
  },
  parcelas: {
    columnas: ['Predio', 'Ubicación', 'Código', 'Hectáreas'],
    ejemplo: [['Estancia La Esperanza', 'Pailón', 'Lote 1', '120'], ['Estancia La Esperanza', 'Pailón', 'Lote 2', '85,5']],
    ayuda: 'Crea el predio si no existe. Si la parcela ya existe, solo actualiza las hectáreas.',
  },
};

const aFilaInsumo = (f: Fila) => ({
  nombre: f.nombre ?? f.insumo ?? '', unidad: f.unidad ?? f.unidaddemedida ?? '', categoria: f.categoria ?? '',
  stock: numero(f.stock ?? f.cantidad), stockMinimo: numero(f.stockminimo ?? f.minimo), precioBs: numero(f.preciobs ?? f.precio ?? f.preciounitario),
  codigo: f.codigo ?? '', marca: f.marca ?? '',
});
const aFilaParcela = (f: Fila) => ({
  predio: f.predio ?? f.estancia ?? '', ubicacion: f.ubicacion ?? f.zona ?? '', codigo: f.codigo ?? f.parcela ?? f.lote ?? '',
  areaHa: numero(f.hectareas ?? f.ha ?? f.superficie ?? f.area),
});

// Arrancar sin cargar todo a mano: insumos con stock y precio, predios y parcelas desde una planilla.
export default function ImportarPage() {
  const { puede } = useAuth();
  const tipos: Tipo[] = puede('campanas.gestionar') ? ['insumos', 'parcelas'] : ['insumos'];
  const [tipo, setTipo] = useState<Tipo>('insumos');
  const [filas, setFilas] = useState<Fila[]>([]);
  const [archivo, setArchivo] = useState('');
  const [resultado, setResultado] = useState<{ creados: number; actualizados: number; errores: string[] } | null>(null);
  const [fallo, setFallo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const p = PLANTILLAS[tipo];

  const bajarPlantilla = () => {
    const csv = [p.columnas, ...p.ejemplo].map((f) => f.map((c) => `"${c}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `plantilla-${tipo}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const elegir = async (f: File | undefined) => {
    setResultado(null); setFallo('');
    if (!f) return;
    try {
      const leidas = await leerPlanilla(f);
      setFilas(leidas);
      setArchivo(f.name);
      if (leidas.length === 0) setFallo('La planilla no tiene filas.');
    } catch {
      setFallo('No se pudo leer el archivo. Use .xlsx o .csv.');
    }
  };

  const importar = async () => {
    setEnviando(true); setFallo('');
    try {
      const cuerpo = tipo === 'insumos' ? filas.map(aFilaInsumo) : filas.map(aFilaParcela);
      setResultado(await apiFetch(`/importar/${tipo}`, { method: 'POST', body: JSON.stringify(cuerpo) }));
      setFilas([]);
    } catch (err) {
      setFallo(err instanceof Error ? err.message : 'No se pudo importar');
    } finally {
      setEnviando(false);
    }
  };

  const vista = (tipo === 'insumos' ? filas.map(aFilaInsumo) : filas.map(aFilaParcela)).slice(0, 8) as Record<string, unknown>[];

  return (
    <section className="feature-page">
      <PageHeading eyebrow="ARRANQUE" titulo="Importar desde Excel" descripcion="Suba su planilla y AgroControl carga todo de una vez." />
      <div className="pestanas">
        {tipos.map((t) => <button key={t} className={`chip${tipo === t ? ' chip--activo' : ''}`} onClick={() => { setTipo(t); setFilas([]); setResultado(null); }}>{t === 'insumos' ? 'Insumos y stock' : 'Predios y parcelas'}</button>)}
      </div>
      <div className="entity-form">
        <p>Columnas: <strong>{p.columnas.join(' · ')}</strong>. {p.ayuda}</p>
        <div className="acciones">
          <Button variant="secondary" type="button" onClick={bajarPlantilla}>Bajar plantilla</Button>
          <label className="boton-archivo">Elegir planilla (.xlsx o .csv)<input type="file" accept=".xlsx,.csv" onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
        {filas.length > 0 && (
          <>
            <p><strong>{archivo}</strong>: {filas.length} filas. Primeras filas tal como se van a cargar:</p>
            <div className="table-responsive">
              <table className="data-table tabla-compacta">
                <thead><tr>{Object.keys(vista[0]).map((k) => <th key={k}>{k}</th>)}</tr></thead>
                <tbody>{vista.map((f, i) => <tr key={i}>{Object.values(f).map((v, j) => <td key={j}>{v === null || v === '' ? '—' : String(v)}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <div className="form-actions"><Button type="button" disabled={enviando} onClick={importar}>{enviando ? 'Importando...' : `Importar ${filas.length} filas`}</Button></div>
          </>
        )}
        {resultado && (
          <div className={resultado.errores.length ? 'form-error' : 'form-success'}>
            {resultado.creados} creados, {resultado.actualizados} actualizados.
            {resultado.errores.length > 0 && <ul>{resultado.errores.map((e) => <li key={e}>{e}</li>)}</ul>}
          </div>
        )}
        {fallo && <div className="form-error">{fallo}</div>}
      </div>
    </section>
  );
}
