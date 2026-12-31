import React, { useEffect, useState } from "react";
import InputText from "@/components/ui/InputText";
import { requiredValidator } from "@/lib/validators/RequiredValidator";

export type NetworkData = {
  name: string;
};

interface NetworkEditorProps {
  data: Partial<NetworkData>;
  selectedNode: { id: string } | null;
  onChange: (data: NetworkData) => void;
}

export default function NetworkEditor({ data, onChange, selectedNode }: NetworkEditorProps) {
  const [name, setName] = useState(data?.name || "");
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    setName(data?.name || "");
  }, [data?.name, selectedNode?.id]);

  const updateName = (value: string) => {
    setName(value);
    onChange({ name: value });
  };

  return (
    <div className="space-y-4 text-darkest">
      <div>
        <h2 className="text-lg font-bold">Red</h2>
        <p className="text-xs text-gray-500">
          Los servicios conectados a una misma red se encuentran por su nombre. Los que no comparten ninguna no se ven entre sí.
        </p>
      </div>

      <InputText
        inputId="network-name"
        label="Nombre de la red"
        type="text"
        placeholder="ej: publica, datos"
        value={name}
        setValue={updateName}
        liveValidators={[requiredValidator]}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
        hint="Docker le asigna las direcciones IP: para conectarte a otro servicio usá su nombre, por ejemplo «mysql»."
      />
    </div>
  );
}
