import React, { useEffect, useState } from "react";
import Field from "@/components/ui/Field";
import InputText from "@/components/ui/InputText";
import AdvancedSettings from "../AdvancedSettings";
import { ipv4Validator, maskValidator } from "@/lib/validators/Ipv4Validator";
import { requiredValidator } from "@/lib/validators/RequiredValidator";
import { editorService } from "@/lib/editor/EditorService";

export type NetworkData = {
  name: string;
  driver: string;
  address: string;
  mask: number;
  gateway: string;
};

interface NetworkEditorProps {
  data: Partial<NetworkData>;
  nodes: any[];
  edges: any[];
  selectedNode: any;
  onChange: (d: NetworkData) => void;
}

const driverInfo = {
  default: "Provee conexión local aislada de forma estándar para los contenedores del stack.",
  bridge: "Crea una red puente de software privada en el host. Los contenedores conectados pueden comunicarse entre sí.",
  overlay: "Habilita la comunicación segura entre múltiples demonios de Docker (Swarm/Hosts distribuidos) sin necesidad de ruteo externo."
};

export default function NetworkEditor({ 
  data, 
  onChange, 
  nodes,
  edges,
  selectedNode
}: NetworkEditorProps) {

  const getInitialState = (): NetworkData => ({
    name: data?.name || "",
    driver: data?.driver || "default",
    address: data?.address || "192.168.5.0",
    mask: typeof data?.mask === "number" ? data.mask : 24,
    gateway: data?.gateway || "192.168.5.1",
  });

  const [form, setForm] = useState<NetworkData>(getInitialState());
  const [showErrors, setShowErrors] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    setForm(getInitialState());
  }, [selectedNode?.id]);

  const updateField = <K extends keyof NetworkData>(key: K, value: NetworkData[K]) => {
    setForm((prev) => {
      const updated = {
        ...prev,
        [key]: value,
      };

      const payload: NetworkData = {
        ...updated,
        address: typeof updated.address === "string" ? updated.address.trim() : "",
        gateway: typeof updated.gateway === "string" ? updated.gateway.trim() : "",
      };

      onChange(payload);
      return updated;
    });
  };

  return (
    <div className="space-y-4 text-darkest">
      <div>
        <h2 className="text-lg font-bold">Red</h2>
        <p className="text-xs text-gray-500">Define el alcance de red y comunicación entre contenedores.</p>
      </div>

      {/* CAMPO NOMBRE */}
      <InputText
        inputId="network-name"
        label="Nombre de la Red"
        type="text"
        placeholder="ej: frontend-net, db-cluster"
        value={form.name}
        setValue={(v: string) => updateField("name", v)}
        liveValidators={[requiredValidator]}
        submitValidators={[requiredValidator]}
        showErrors={showErrors}
        setShowError={setShowErrors}
      />

      {/* SELECTOR DE DRIVER */}
      <Field label="Driver de Red" hint={driverInfo[form.driver as keyof typeof driverInfo] || driverInfo.default}>
        {(control) => (
          <select
            {...control}
            value={form.driver}
            onChange={(e) => updateField("driver", e.target.value)}
          >
            <option value="default">Default (Bridge estándar)</option>
            <option value="bridge">Bridge</option>
            <option value="overlay">Overlay</option>
          </select>
        )}
      </Field>

      {/* ADVANCED CONFIGURATION */}
      <AdvancedSettings open={showAdvanced} onToggle={() => setShowAdvanced(!showAdvanced)}>
        {/* NOTA INFO */}
        <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-lg">
          <p className="text-xs text-blue-800 leading-normal">
            <strong>Nota:</strong> Si no se altera la subred en los ajustes avanzados, Docker asignará un direccionamiento dinámico automático compatible con el driver seleccionado al desplegar.
          </p>
        </div>

        {/* DIRECCIÓN IPV4 + MÁSCARA */}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <InputText
              label="Dirección Subnet (IPv4)"
              type="text"
              placeholder="ej: 172.20.0.0"
              value={form.address}
              setValue={(v: string) => updateField("address", v)}
              liveValidators={[ipv4Validator]}
              showErrors={showErrors}
              setShowError={setShowErrors}
            />
          </div>

          <div>
            <InputText
              label="Máscara (CIDR)"
              type="number"
              placeholder="24"
              value={String(form.mask)}
              setValue={(v: string) => updateField("mask", Number(v))}
              liveValidators={[maskValidator]}
              showErrors={showErrors}
              setShowError={setShowErrors}
            />
          </div>
        </div>

        {/* GATEWAY */}
        <InputText
          label="Puerta de Enlace (Gateway)"
          type="text"
          placeholder="ej: 172.20.0.1"
          value={form.gateway}
          setValue={(v: string) => updateField("gateway", v)}
          liveValidators={[ipv4Validator]}
          showErrors={showErrors}
          setShowError={setShowErrors}
        />
      </AdvancedSettings>
    </div>
  );
}