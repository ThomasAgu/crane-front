import React, { useState, useEffect, useRef } from "react";
import Field from "@/components/ui/Field";
import { searchDockerImages } from "@/lib/editor/DockerHubService";

export default function DockerImageSelector({
  value,
  onChange,
  onPickImage,
}: {
  value: string;
  onChange: (v: string) => void;
  onPickImage?: (v: string) => void;
}) {
  const [query, setQuery] = useState(value || "");
  const [results, setResults] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const hasInteracted = useRef(false);

  useEffect(() => {
    if (!hasInteracted.current || !query) {
      setResults([]);
      if (!query) setIsOpen(false);
      return;
    }
    const timeout = setTimeout(async () => {
      setLoading(true);
      const images = await searchDockerImages(query);
      setResults(images);
      setLoading(false);
      setIsOpen(true);
    }, 400);
    return () => clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    if (value || !hasInteracted.current) {
      setQuery(value || "");
      if (value) hasInteracted.current = false;
    }
  }, [value]);

  const handleInputChange = (nextValue: string) => {
    hasInteracted.current = true;
    setQuery(nextValue);
    onChange("");
  };

  const handlePick = (name: string) => {
    setQuery(name);
    hasInteracted.current = false;
    setIsOpen(false);
    (onPickImage ?? onChange)(name);
  };

  return (
    <div className="relative">
      <Field
        label="Imagen"
        id="service-image"
        required
        error={query ? null : "La imagen del contenedor es obligatoria."}
        hint={loading ? "Buscando…" : value ? undefined : "Elegí una imagen de los resultados."}
      >
        {(control) => (
          <input
            {...control}
            data-editor-field="service-image"
            type="text"
            autoComplete="off"
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Buscar imagen en Docker Hub"
          />
        )}
      </Field>

      {isOpen && results.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border bg-white shadow-md">
          {results.map((img) => (
            <li key={img.name}>
              <button
                type="button"
                onClick={() => handlePick(img.name)}
                className="w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-blue-50 focus-visible:bg-blue-50"
              >
                <span className="font-medium text-gray-800">{img.name}</span>
                {img.official && <span className="ml-2 text-xs font-semibold text-blue-700">Oficial</span>}
                {img.description && <span className="block truncate text-xs text-gray-600">{img.description}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
