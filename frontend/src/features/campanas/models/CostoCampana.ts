import type { CategoriaInsumo } from '../../insumos/models/Insumo';

export type CategoriaGasto =
  | 'MAQUINARIA' | 'CONTRATISTA' | 'MANO_DE_OBRA' | 'FLETE' | 'ARRIENDO' | 'SEGURO' | 'ASESORIA' | 'OTRO';

export const NOMBRE_GASTO: Record<CategoriaGasto, string> = {
  MAQUINARIA: 'Maquinaria',
  CONTRATISTA: 'Contratista',
  MANO_DE_OBRA: 'Mano de obra',
  FLETE: 'Flete',
  ARRIENDO: 'Arriendo',
  SEGURO: 'Seguro',
  ASESORIA: 'Asesoría',
  OTRO: 'Otro',
};

export interface GastoCampana {
  id: number;
  campanaId: number;
  categoria: CategoriaGasto;
  concepto: string;
  montoBs: number;
  fecha: string;
  usuarioId: number;
}

export interface CostoCampana {
  campanaId: number;
  cultivo: string | null;
  areaHa: number | null;
  costoInsumosBs: number;
  otrosGastosBs: number;
  costoTotalBs: number;
  costoPorHaBs: number | null;
  toneladasNetas: number;
  rendimientoTPorHa: number | null;
  costoPorToneladaBs: number | null;
  precioVentaBsT: number | null;
  ingresoBs: number | null;
  margenBs: number | null;
  margenPorHaBs: number | null;
  rendimientoEquilibrioTPorHa: number | null;
  insumosSinPrecio: number;
  insumos: {
    insumoId: number;
    nombre: string;
    categoria: CategoriaInsumo;
    unidadMedida: string;
    cantidad: number;
    costoUnitarioBs: number | null;
    costoBs: number | null;
  }[];
  gastosPorCategoria: { categoria: CategoriaGasto; montoBs: number }[];
  gastos: GastoCampana[];
  maquinariaPropiaBs: number;
  jornalesBs: number;
  contratistasBs: number;
  presupuesto: { rubro: RubroPresupuesto; presupuestoBs: number | null; realBs: number }[];
  ingresoDeVentas: boolean;
}

export type RubroPresupuesto = 'INSUMOS' | 'MAQUINARIA' | 'MANO_DE_OBRA' | 'CONTRATISTA' | 'ARRIENDO' | 'FLETE' | 'OTROS';
export const NOMBRE_RUBRO: Record<RubroPresupuesto, string> = {
  INSUMOS: 'Insumos', MAQUINARIA: 'Maquinaria', MANO_DE_OBRA: 'Mano de obra', CONTRATISTA: 'Contratistas',
  ARRIENDO: 'Arriendo', FLETE: 'Flete', OTROS: 'Otros',
};
