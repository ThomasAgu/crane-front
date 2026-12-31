import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import InputText from "@/components/ui/InputText";
import AdvancedSettings from "../AdvancedSettings";
import { editorService } from "@/lib/editor/EditorService";
import { dockerDefaults } from "@/lib/editor/DockerDefaults";
import DockerImageSelector from "./DockerHubSelector";
import EnvironmentVariablesEditor from "./EnvironmentVariablesEditor";
import { requiredValidator } from "@/lib/validators/RequiredValidator";
import { portsValidator } from "@/lib/validators/PortsValidator";
import Badge from "@/components/ui/Badge";
import type { ResourceFields } from "@/lib/editor/resources";

export type StartupScript = {
  name: string;
  content: string;
  type: string;
};

export type ServiceData = ResourceFields & {
  name?: string;
  labels?: string[];
  image?: string;
  ports?: string;
  networks?: string[];
  volumes?: string[];
  environment?: Record<string, string>;
  startupScripts?: StartupScript[];
  command?: string;
  restartPolicy?: string;
};

interface ServiceEditorProps {
  data: ServiceData;
  nodes: any[];
  edges: any[];
  selectedNode: any;
  onChange: (d: ServiceData) => void;
}

const restartPolicyInfo = {
  "unless-stopped": "Se reinicia automáticamente a menos que el usuario lo detenga de forma explícita.",
  "always": "Se reinicia siempre que el contenedor se detenga o falle, e incluso al iniciar el demonio de Docker.",
  "on-failure": "Se reinicia automáticamente solo si el contenedor falla debido a un error (código de salida distinto de 0).",
  "no": "El contenedor nunca se reiniciará automáticamente si se cae o se detiene.",
};

const RESOURCE_FIELDS = [
  { key: "cpus", label: "CPU (núcleos)", placeholder: "ej: 0.5" },
  { key: "maxCpus", label: "CPU máxima", placeholder: "ej: 1" },
  { key: "memory", label: "Memoria (MB)", placeholder: "ej: 256" },
  { key: "maxMemory", label: "Memoria máxima", placeholder: "ej: 512" },
] as const;

export default function ServiceEditor({
  data,
  nodes,
  edges,
  selectedNode,
  onChange,
}: ServiceEditorProps) {
  const [form, setForm] = useState<ServiceData>(data || {});
  const [triggerErrors, setTriggerErrors] = useState(false);

  const [showAdvanced, setShowAdvanced] = useState(false);
  
  const [connectedNetworks, setConnectedNetworks] = useState<any[]>([]);
  const [connectedVolumes, setConnectedVolumes] = useState<any[]>([]);

  useEffect(() => {
    const freshData = data || {};
    setForm(freshData);
  }, [data, selectedNode?.id]);

  useEffect(() => {
    const handleFocusField = (event: Event) => {
      const field = (event as CustomEvent<{ field?: string }>).detail?.field;
      if (field === "service-ports" || field === "service-resources" || field?.startsWith("service-environment-")) {
        setShowAdvanced(true);
      }
    };

    window.addEventListener("editor:focus-field", handleFocusField);
    return () => window.removeEventListener("editor:focus-field", handleFocusField);
  }, []);

  useEffect(() => {
    if (selectedNode) {
      const networks = editorService.getNetworkDataBySelectedNode(selectedNode);
      const volumes = editorService.getVolumeNamesBySelectedNode(selectedNode);
      setConnectedVolumes(volumes);
      setConnectedNetworks(networks);
    }
  }, [nodes, edges, selectedNode]);

  const updateField = <K extends keyof ServiceData>(key: K, value: ServiceData[K]) => {
    const updated = {
      ...form,
      [key]: value,
    };
    setForm(updated);
    onChange(updated);
  };

  const handleImagePicked = (imageName: string) => {
    let updated = { ...form, image: imageName };

    const defaults = dockerDefaults[imageName];
    if (defaults) {
      updated = {
        ...updated,
        ports: defaults.ports?.join(", ") || updated.ports,
        volumes: defaults.volumes || updated.volumes,
        networks: defaults.networks || updated.networks,
        environment: defaults.environment || updated.environment,
      };
    }

    setForm(updated);
    onChange(updated);

    if (selectedNode?.id) {
      const res = editorService.applyImageDefaultsToNode(selectedNode.id, imageName);
      window.dispatchEvent(new CustomEvent("editorService:updated", { detail: res }));
    }
  };

  const handleStartupScriptUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    const newScripts: StartupScript[] = [...(form.startupScripts || [])];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const content = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = reject;
        reader.readAsText(file);
      });

      const fileType = file.name.split(".").pop() || "txt";
      newScripts.push({
        name: file.name,
        content,
        type: fileType,
      });
    }

    updateField("startupScripts", newScripts);
    event.target.value = "";
  };

  const removeStartupScript = (index: number) => {
    const updated = (form.startupScripts || []).filter((_, i) => i !== index);
    updateField("startupScripts", updated);
  };

  return (
    <div className="space-y-4 text-darkest">
      <div>
        <h2 className="text-lg font-bold">Servicio</h2>
        <p className="text-xs text-gray-500">Definí la imagen usada y su configuración.</p>
      </div>

      {/* CAMPO NOMBRE: Validado en vivo y al guardar */}
      <InputText
        inputId="service-name"
        label="Nombre del servicio"
        type="text"
        placeholder="ej: api-gateway, worker-node"
        value={form.name || ""}
        setValue={(val: string) => updateField("name", val)}
        liveValidators={[requiredValidator]}
        submitValidators={[requiredValidator]}
        showErrors={triggerErrors}
        setShowError={setTriggerErrors}
      />

      {/* CAMPO LABELS */}
      <InputText
        label="Labels (Etiquetas)"
        type="text"
        placeholder="ej: producción, v1, backend"
        value={(form.labels || []).join(",")}
        setValue={(val: string) =>
          updateField(
            "labels",
            val.split(",")
          )
        }
        setShowError={setTriggerErrors}
      />

      {/* CAMPO IMAGEN: DockerHub Selector + Buscador + Validador */}
      <DockerImageSelector
        value={form.image || ""}
        onChange={(val) => updateField("image", val)}
        onPickImage={handleImagePicked}
      />

      {/* ADVANCED OPTIONS */}
      <AdvancedSettings open={showAdvanced} onToggle={() => setShowAdvanced(!showAdvanced)}>
        {/* INFORMACIÓN SOBRE LA RED POR DEFECTO */}
        <div className="p-3 bg-blue-50/60 border border-blue-100 rounded-lg">
          <p className="text-xs text-blue-800 leading-normal">
            <strong>Nota:</strong> Si no cambiás estos ajustes, se usan los de la imagen elegida.
          </p>
        </div>
        {/* CAMPO PUERTOS */}
        <div>
          <InputText
            inputId="service-ports"
            label="Puertos expuestos"
            type="text"
            placeholder="ej: 8080:80, 3306:3306"
            value={Array.isArray(form.ports) ? form.ports.join(", ") : form.ports || ""}
            setValue={(val: string) => updateField("ports", val)}
            liveValidators={[portsValidator]}
            submitValidators={[portsValidator]}
            showErrors={triggerErrors}
            setShowError={setTriggerErrors}
          />
        </div>

        {/* CAMPO COMMAND (CMD) */}
        <div>
          <InputText
            label="Comando de inicio (CMD)"
            type="text"
            placeholder="ej: npm install && node server.js"
            value={form.command || ""}
            setValue={(val: string) => updateField("command", val)}
            setShowError={setTriggerErrors}
          />
        </div>

        {/* RECURSOS */}
        <fieldset className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <legend className="px-1 text-sm font-semibold text-gray-800">Recursos</legend>
          <p className="mb-3 text-xs text-gray-500">
            Opcional. El máximo es hasta dónde puede subirlos una alerta con la acción «Subir CPU y memoria».
          </p>
          <div className="grid grid-cols-2 gap-3">
            {RESOURCE_FIELDS.map(({ key, label, placeholder }) => (
              <InputText
                key={key}
                inputId={key === "cpus" ? "service-resources" : undefined}
                label={label}
                type="text"
                placeholder={placeholder}
                value={form[key] || ""}
                setValue={(val: string) => updateField(key, val)}
              />
            ))}
          </div>
        </fieldset>

        {/* RESTART POLICY */}
        <Field label="Política de reinicio" hint={restartPolicyInfo[(form.restartPolicy as keyof typeof restartPolicyInfo) || "unless-stopped"]}>
          {(control) => (
            <select
              {...control}
              value={form.restartPolicy || "unless-stopped"}
              onChange={(e) => updateField("restartPolicy", e.target.value)}
            >
              <option value="unless-stopped">Unless Stopped (Recomendado)</option>
              <option value="always">Always</option>
              <option value="on-failure">On Failure</option>
              <option value="no">No reiniciar (None)</option>
            </select>
          )}
        </Field>

        {/* VARIABLES DE ENTORNO */}
        <div className="p-4 mt-4 mb-4 border border-gray-200 rounded-lg bg-white shadow-sm">
          <EnvironmentVariablesEditor
            variables={form.environment || {}}
            onChange={(val) => updateField("environment", val)}
            fieldPrefix="service-environment"
          />
        </div>

        {/* SCRIPTS DE INICIO */}
        <div>
          <h3 className="text-sm font-semibold mb-2 text-gray-800">Scripts de arranque (Entrypoints)</h3>
          {(form.startupScripts || []).length === 0 && (
            <p className="mb-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              <strong>Advertencia:</strong> Este servicio no tiene scripts de arranque.
            </p>
          )}
          <div className="border rounded-lg p-4 bg-gray-50 space-y-3">
            <div>
              <input
                type="file"
                aria-label="Agregar scripts de arranque"
                multiple
                accept=".json,.sql,.sh,.js,.py,.sql.gz"
                onChange={handleStartupScriptUpload}
                className="block w-full text-xs text-gray-500
                  file:mr-4 file:py-1.5 file:px-3
                  file:rounded-md file:border-0
                  file:text-xs file:font-semibold
                  file:bg-blue-50 file:text-blue-700
                  hover:file:bg-blue-100 cursor-pointer"
              />
              <p className="text-[10px] text-gray-400 mt-1">
                Extensiones válidas: .json, .sql, .sh, .js, .py, .sql.gz
              </p>
            </div>

            {(form.startupScripts || []).length > 0 && (
              <div className="space-y-2 pt-2 border-t border-gray-200">
                <p className="text-xs font-medium text-gray-600">Archivos cargados:</p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {(form.startupScripts || []).map((script, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-white p-2 rounded border border-gray-200 shadow-xs"
                    >
                      <div className="overflow-hidden mr-2">
                        <div className="text-xs font-medium text-gray-800 truncate">{script.name}</div>
                        <div className="text-[10px] text-gray-400 font-mono">
                          {script.type.toUpperCase()} • {Math.round(script.content.length / 1024) || 1} KB
                        </div>
                      </div>
                      <Button
                        variant="dangerSubtle" size="sm" iconOnly aria-label={`Quitar ${script.name}`}
                        onClick={() => removeStartupScript(index)}
                      >
                        <X size={16} aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
              )}
            </div>
          </div>
      </AdvancedSettings>

      {/* SECCIÓN REDES (Calculada de forma reactiva por conexiones del grafo) */}
      <div>
        <h3 className="text-sm font-semibold mb-2 text-gray-800">Redes conectadas</h3>
        {connectedNetworks.length === 0 && (
          <p className="mb-2 rounded border border-gray-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
            <strong>Advertencia:</strong> Este servicio no tiene redes conectadas. Conectá un nodo de red si necesita comunicarse con otros servicios.
          </p>
        )}
        <div className="border rounded-lg p-3 bg-gray-50 border-gray-200 max-h-40 overflow-y-auto">
          {connectedNetworks.length > 0 ? (
            <ul className="space-y-2">
              {connectedNetworks.map((network: any, idx) => (
                <li
                  key={network.name || idx}
                  className="flex items-center justify-between bg-white shadow-sm border border-gray-200 rounded-md px-3 py-2"
                >
                  <div>
                    <p className="font-medium text-sm text-gray-700">🌐 {network.name}</p>
                  </div>
                  <Badge tone="info">Conectado</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-400 text-xs italic text-center py-2">
              Conectá un nodo de red para asociarlo.
            </p>
          )}
        </div>
      </div>

      {/* SECCIÓN VOLÚMENES (Calculada de forma reactiva por conexiones del grafo) */}
      <div>
        <h3 className="text-sm font-semibold mb-2 text-gray-800">Volúmenes montados</h3>
        <div className="border rounded-lg p-3 bg-gray-50 border-gray-200 max-h-40 overflow-y-auto">
          {connectedVolumes.length > 0 ? (
            <ul className="space-y-2">
              {connectedVolumes.map((volume: any, idx) => (
                <li
                  key={volume.name || idx}
                  className="bg-white shadow-sm border border-gray-200 rounded-md px-3 py-2"
                >
                  <div className="flex justify-between items-center mb-1">
                    <p className="font-medium text-sm text-gray-700">💾 {volume.name}</p>
                    <Badge tone="success">Activo</Badge>
                  </div>
                  {volume.containerPath && (
                    <p className="text-xs text-gray-500 truncate font-mono bg-gray-50 p-1 rounded">
                      contenedor: {volume.containerPath}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-400 text-xs italic text-center py-2">
              Conectá un nodo de volumen para montarlo.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}