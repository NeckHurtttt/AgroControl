import { useState } from "react";
import { Text, View } from "react-native";
import { aParcelaDatos, validarParcela, type Errores, type ParcelaDatos, type ParcelaForm as Form } from "../domain/validaciones";
import { useEnvio } from "../hooks/useEnvio";
import type { Parcela, Predio } from "../models/agro";
import { Aviso, Boton, Campo, Opcion, estilos } from "./ui";

type Props = {
  predios: readonly Predio[];
  inicial?: Parcela;
  predioInicial?: number | null;
  textoBoton: string;
  alGuardar: (datos: ParcelaDatos) => Promise<void>;
};

export function ParcelaForm({ predios, inicial, predioInicial = null, textoBoton, alGuardar }: Props) {
  const [form, setForm] = useState<Form>({
    predioId: inicial?.predioId ?? predioInicial,
    codigo: inicial?.codigo ?? "",
    areaHa: inicial ? String(inicial.areaHa).replace(".", ",") : "",
  });
  const [errores, setErrores] = useState<Errores<Form>>({});
  const { enviando, error, enviar } = useEnvio();

  const cambiar = <K extends keyof Form>(campo: K, valor: Form[K]) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const guardar = () => {
    const nuevos = validarParcela(form, predios.map((p) => p.id));
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;
    void enviar(() => alGuardar(aParcelaDatos(form)));
  };

  return (
    <View style={estilos.formulario}>
      <View style={estilos.grupo} accessibilityRole="radiogroup">
        <Text style={estilos.etiqueta}>Predio al que pertenece</Text>
        {predios.map((p) => (
          <Opcion key={p.id} texto={p.activo ? p.nombre : `${p.nombre} (inactivo)`} elegida={form.predioId === p.id} alElegir={() => cambiar("predioId", p.id)} />
        ))}
        {errores.predioId && <Text style={estilos.errorCampo}>{errores.predioId}</Text>}
      </View>
      <Campo etiqueta="Código" value={form.codigo} onChangeText={(t) => cambiar("codigo", t)} error={errores.codigo} autoCapitalize="characters" autoCorrect={false} maxLength={30} placeholder="P-01" />
      <Campo etiqueta="Área (ha)" value={form.areaHa} onChangeText={(t) => cambiar("areaHa", t)} error={errores.areaHa} keyboardType="decimal-pad" placeholder="12,5" />
      {error && <Aviso tipo="error" texto={error} />}
      <Boton texto={textoBoton} ocupado={enviando} alPulsar={guardar} />
    </View>
  );
}
