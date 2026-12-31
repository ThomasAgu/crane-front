import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import Button from "@/components/ui/Button";
import Modal, { ModalActions } from "@/components/ui/Modal";
import styles from "./ConfigurationEditor.module.css";

const FILE_NAME = "docker-compose.yml";

export default function ComposePreview({ content, onClose }: { content: string; onClose: () => void }) {
  const [copy, setCopy] = useState<"idle" | "copied" | "error">("idle");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopy("copied");
    } catch (error) {
      console.error(error);
      setCopy("error");
    }
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(new Blob([content], { type: "text/yaml" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: FILE_NAME });
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      title={FILE_NAME}
      description="Es lo que Docker va a crear a partir de tu diagrama. Para usarlo sin CRANE, guardalo en una carpeta y ejecutá «docker compose up»."
      size="xl"
      onClose={onClose}
      closeOnBackdrop
    >
      <pre className={styles.fileContent} tabIndex={0} aria-label={`Contenido de ${FILE_NAME}`}><code>{content}</code></pre>
      {copy === "error" && <p role="alert" className="mt-2 text-sm text-red-700">No se pudo copiar el archivo. Intentalo de nuevo.</p>}
      <ModalActions>
        <Button variant="secondary" onClick={onClose}>Cerrar</Button>
        <Button variant="secondary" onClick={handleDownload}>
          <Download size={17} aria-hidden="true" />
          Descargar
        </Button>
        <Button onClick={() => void handleCopy()}>
          {copy === "copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
          {copy === "copied" ? "Copiado" : "Copiar"}
        </Button>
      </ModalActions>
    </Modal>
  );
}
