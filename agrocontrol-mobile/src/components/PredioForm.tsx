import { useState } from "react";
import { Switch, Text, View } from "react-native";
import { aPredioDatos, validarPredio, type Errores, type PredioDatos, type PredioForm as Form } from "../domain/validaciones";
import { useEnvio } from "../hooks/useEnvio";
import type { Predio } from "../models/agro";
import { Aviso, Boton, Campo, estilos } from "./ui";

type Props = { inicial?: Predio; textoBoton: string; alGuardar: (datos: PredioDatos) => Promise<void> };

// Sirve para crear y editar. No sabe si se guarda en memoria, en SQLite o en el servidor: eso lo decide el padre.
export function PredioForm({ inicial, textoBoton, alGuardar }: Props) {
  const [form, setForm] = useState<Form>({
    nombre: inicial?.nombre ?? "",
    ubicacion: inicial?.ubicacion ?? "",
    areaHa: inicial ? String(inicial.areaHa).replace(".", ",") : "",
    activo: inicial?.activo ?? true,
  });
  const [errores, setErrores] = useState<Errores<Form>>({});
  const { enviando, error, enviar } = useEnvio();

  const cambiar = <K extends keyof Form>(campo: K, valor: Form[K]) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const guardar = () => {
    const nuevos = validarPredio(form);
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return; // con errores no se llama a nadie
    void enviar(() => alGuardar(aPredioDatos(form)));
  };

  return (
    <View style={estilos.formulario}>
      <Campo etiqueta="Nombre" value={form.nombre} onChangeText={(t) => cambiar("nombre", t)} error={errores.nombre} maxLength={100} placeholder="Fundo San José" />
      <Campo etiqueta="Ubicación" value={form.ubicacion} onChangeText={(t) => cambiar("ubicacion", t)} error={errores.ubicacion} maxLength={200} placeholder="Warnes" />
      <Campo etiqueta="Área (ha)" value={form.areaHa} onChangeText={(t) => cambiar("areaHa", t)} error={errores.areaHa} keyboardType="decimal-pad" placeholder="75,5" />
      <View style={[estilos.fila, { alignItems: "center" }]}>
        <Switch value={form.activo} onValueChange={(v) => cambiar("activo", v)} accessibilityLabel="Predio activo" />
        <Text style={estilos.etiqueta}>{form.activo ? "Activo" : "Inactivo"}</Text>
      </View>
      {error && <Aviso tipo="error" texto={error} />}
      <Boton texto={textoBoton} ocupado={enviando} alPulsar={guardar} />
    </View>
  );
}
