import React, { useEffect, useState } from "react";
import InputText from "@/components/ui/InputText";
import { requiredValidator } from "@/lib/validators/RequiredValidator";
import { PathValidator } from "@/lib/validators/PathValidator";

export type VolumeData = {
  name: string;
  containerPath: string;
};

interface VolumeEditorProps {
  data: Partial<VolumeData>;
  onChange: (d: VolumeData) => void;
}

export default function VolumeEditor({ data, onChange }: VolumeEditorProps) {
  
  const getInitialState = (): VolumeData => ({
    name: data?.name || "",
    containerPath: data?.containerPath || "",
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
        <p className="text-xs text-gray-500">Guarda datos del contenedor en un volumen propio de la aplicación.</p>
      </div>

      <InputText
        label="Nombre del volumen / ID"
        type="text"
        placeholder="ej: db-data, uploads-bucket"
        value={form.name}
        setValue={(v: string) => updateField("name", v)}
        liveValidators={[requiredValidator]}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
      />

      <div className="border border-gray-200 rounded-xl p-4 bg-white shadow-sm space-y-4">
        <h3 className="text-sm font-semibold text-gray-800 border-b pb-1.5">Punto de montaje</h3>
        
        <InputText
          inputId="service-volume"
          label="Ruta destino en el contenedor (Container Path)"
          type="text"
          placeholder="ej: /var/lib/mysql, /app/storage"
          value={form.containerPath}
          setValue={(v: string) => updateField("containerPath", v)}
          liveValidators={[PathValidator, requiredValidator]}
          showErrors={showErrors}
          setShowError={setShowErrors}
          hint="Carpeta interna del contenedor cuyos datos se conservan. No se pueden usar carpetas de la computadora."
        />

      </div>
    </div>
  );
}