import React, { useEffect, useState } from "react";
import Field from "@/components/ui/Field";
import InputText from "@/components/ui/InputText";
import { requiredValidator } from "@/lib/validators/RequiredValidator";
import { PathValidator } from "@/lib/validators/PathValidator";

export type VolumeData = {
  name: string;
  type: "volume" | "bind";
  containerPath: string;
  localPath: string;
};

interface VolumeEditorProps {
  data: Partial<VolumeData>;
  onChange: (d: VolumeData) => void;
}

const volumeTypeInfo = {
  volume: "Volumen gestionado por Docker. Ideal para persistencia general. Tú defines el tamaño máximo en disco y el orquestador se encarga del resto.",
  bind: "Montaje directo del sistema de archivos del Host (Bind Mount). Vincula una carpeta real de tu servidor directamente dentro del contenedor."
};

export default function VolumeEditor({ data, onChange }: VolumeEditorProps) {
  
  const getInitialState = (): VolumeData => ({
    name: data?.name || "",
    type: data?.type || "volume",
    containerPath: data?.containerPath || "",
    localPath: data?.localPath || "",
  });

  const [form, setForm] = useState<VolumeData>(getInitialState());
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    setForm(getInitialState());
  }, [data?.name]);

  const updateField = <K extends keyof VolumeData>(key: K, value: VolumeData[K]) => {
  setForm((prev) => {
    const updated = {
      ...prev,
      [key]: value,
    };

    onChange(updated);
    return updated;
  });
};

  return (
    <div className="space-y-4 text-darkest">
      <div>
        <h2 className="text-lg font-bold">Volumen</h2>
        <p className="text-xs text-gray-500">Define el almacenamiento persistente para contenedores.</p>
      </div>

      <InputText
        label="Nombre del Volumen / ID"
        type="text"
        placeholder="ej: db-data, uploads-bucket"
        value={form.name}
        setValue={(v: string) => updateField("name", v)}
        liveValidators={[requiredValidator]}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
      />

      <Field label="Tipo de Montaje" hint={volumeTypeInfo[form.type]}>
        {(control) => (
          <select
            {...control}
            value={form.type}
            onChange={(e) => updateField("type", e.target.value as "volume" | "bind")}
          >
            <option value="volume">Named Volume (Volumen Nominado)</option>
            <option value="bind">Bind Mount (Carpeta del Servidor/Host)</option>
          </select>
        )}
      </Field>

      <div className="border border-gray-200 rounded-xl p-4 bg-white shadow-sm space-y-4">
        <h3 className="text-sm font-semibold text-gray-800 border-b pb-1.5">Puntos de Montaje</h3>
        
        <InputText
          inputId="service-volume"
          label="Ruta destino en el Contenedor (Container Path)"
          type="text"
          placeholder="ej: /var/lib/mysql, /app/storage"
          value={form.containerPath}
          setValue={(v: string) => updateField("containerPath", v)}
          liveValidators={[PathValidator, requiredValidator]}
          showErrors={showErrors}
          setShowError={setShowErrors}
          hint="Carpeta interna del contenedor donde se montarán los datos persistidos."
        />

        {form.type === "bind" && (
          <div className="animate-fadeIn">
            <InputText
              label="Ruta origen en el Servidor (Host Path)"
              type="text"
              placeholder="ej: /home/user/app_data, ./data"
              value={form.localPath}
              setValue={(v: string) => updateField("localPath", v)}
              liveValidators={[PathValidator, requiredValidator]}
              showErrors={showErrors}
              setShowError={setShowErrors}
              hint="Ruta absoluta o relativa en la máquina host física."
            />
          </div>
        )}
      </div>
    </div>
  );
}