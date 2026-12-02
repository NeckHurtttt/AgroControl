import * as SQLite from "expo-sqlite";
import type { PredioDatos } from "../domain/validaciones";
import { ApiError, mensajeDe } from "../infra/http/errores";
import { prediosApi } from "../infra/http/prediosApi";
import type { Predio } from "../models/agro";

// Dos tablas distintas a propósito:
//   predio_cache     = última copia CONFIRMADA por el servidor (solo lectura)
//   predio_pendiente = cambios hechos sin conexión, todavía NO confirmados
type Fila = { id: number; nombre: string; ubicacion: string; area_ha: number; activo: number; version: number };
export type PredioLocal = Predio & { version: number; pendiente: boolean };

let abierta: Promise<SQLite.SQLiteDatabase> | null = null;

async function abrir(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync("agrocontrol.db");
  const columnas = `(id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, ubicacion TEXT NOT NULL,
    area_ha REAL NOT NULL, activo INTEGER NOT NULL, version INTEGER NOT NULL)`;
  await db.execAsync(
    `CREATE TABLE IF NOT EXISTS predio_cache ${columnas}; CREATE TABLE IF NOT EXISTS predio_pendiente ${columnas};`,
  );
  return db;
}

function base(): Promise<SQLite.SQLiteDatabase> {
  abierta ??= abrir().catch((e) => {
    abierta = null; // si falló al abrir, el próximo intento vuelve a probar
    throw e;
  });
  return abierta;
}

// Los valores siempre van con ? (parámetros), nunca pegados al texto del SQL.
const INSERTAR = (tabla: string) =>
  `INSERT OR REPLACE INTO ${tabla} (id, nombre, ubicacion, area_ha, activo, version) VALUES (?, ?, ?, ?, ?, ?)`;
const valores = (id: number, d: PredioDatos, version: number) => [id, d.nombre, d.ubicacion, d.areaHa, d.activo ? 1 : 0, version];

const aLocal = (f: Fila, pendiente: boolean): PredioLocal => ({
  id: f.id,
  nombre: f.nombre,
  ubicacion: f.ubicacion,
  areaHa: f.area_ha,
  activo: f.activo === 1,
  version: f.version,
  pendiente,
});

export async function listarCache(): Promise<PredioLocal[]> {
  const db = await base();
  const copia = await db.getAllAsync<Fila>("SELECT * FROM predio_cache ORDER BY id");
  const pendientes = await db.getAllAsync<Fila>("SELECT * FROM predio_pendiente ORDER BY id");
  const porId = new Map(pendientes.map((p) => [p.id, p]));
  const lista = copia.map((c) => aLocal(porId.get(c.id) ?? c, porId.has(c.id)));
  // Un pendiente cuyo predio ya no está en el servidor se sigue mostrando, para poder descartarlo
  const ids = new Set(copia.map((c) => c.id));
  return [...lista, ...pendientes.filter((p) => !ids.has(p.id)).map((p) => aLocal(p, true))];
}

// Primero se baja todo y recién después se reemplaza la copia: si la red falla, la copia anterior queda intacta.
export async function descargarPredios(): Promise<number> {
  const remotos = await prediosApi.listar();
  const db = await base();
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM predio_cache");
    for (const p of remotos) await db.runAsync(INSERTAR("predio_cache"), valores(p.id, p, p.version ?? 0));
  });
  return remotos.length;
}

// Si ya había un cambio pendiente, conserva la versión sobre la que se empezó a editar.
export async function dejarPendiente(id: number, datos: PredioDatos, version: number): Promise<void> {
  const db = await base();
  const previo = await db.getFirstAsync<{ version: number }>("SELECT version FROM predio_pendiente WHERE id = ?", id);
  await db.runAsync(INSERTAR("predio_pendiente"), valores(id, datos, previo?.version ?? version));
}

export async function descartarPendiente(id: number): Promise<void> {
  await (await base()).runAsync("DELETE FROM predio_pendiente WHERE id = ?", id);
}

export type ResultadoSync = { correctos: number; fallidos: string[] };

// Manual: el usuario decide cuándo. Un 409 NO se borra ni se fuerza; queda pendiente hasta que alguien decida.
export async function sincronizar(): Promise<ResultadoSync> {
  const db = await base();
  const pendientes = await db.getAllAsync<Fila>("SELECT * FROM predio_pendiente ORDER BY id");
  const resultado: ResultadoSync = { correctos: 0, fallidos: [] };
  for (const fila of pendientes) {
    const p = aLocal(fila, true);
    const datos = { nombre: p.nombre, ubicacion: p.ubicacion, areaHa: p.areaHa, activo: p.activo };
    try {
      const guardado = await prediosApi.editar(p.id, datos, p.version);
      await db.withTransactionAsync(async () => {
        await db.runAsync("DELETE FROM predio_pendiente WHERE id = ?", p.id);
        await db.runAsync(INSERTAR("predio_cache"), valores(guardado.id, guardado, guardado.version ?? 0));
      });
      resultado.correctos++;
    } catch (e) {
      resultado.fallidos.push(`${p.nombre}: ${mensajeDe(e)}`);
      // Sin red o sin sesión no tiene sentido seguir con los demás
      if (e instanceof ApiError && (e.status === 0 || e.status === 401)) break;
    }
  }
  return resultado;
}

export async function contarPendientes(): Promise<number> {
  const fila = await (await base()).getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM predio_pendiente");
  return fila?.total ?? 0;
}

export async function borrarDatosLocales(): Promise<void> {
  await (await base()).execAsync("DELETE FROM predio_cache; DELETE FROM predio_pendiente;");
}
