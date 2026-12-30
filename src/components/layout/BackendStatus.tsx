"use client";

import { useQuery } from "@tanstack/react-query";
import apiRequest, { API_URL } from "@/lib/api/apiClient";
import Button from "@/components/ui/Button";
import styles from "./BackendStatus.module.css";

const BACKEND_REPOSITORY = "https://github.com/ThomasAgu/Crane-Back";

export default function BackendStatus() {
  const { isError, isFetching, refetch } = useQuery({
    queryKey: ["backend-health"],
    queryFn: () => apiRequest<{ status: string }>("/health", "GET", undefined, false),
    retry: false,
    refetchInterval: (query) => (query.state.status === "error" ? 5_000 : 30_000),
  });

  if (!isError) return null;

  return (
    <section role="alert" className={styles.notice}>
      <div className={styles.header}>
        <p>
          <strong>No hay conexión con el backend de CRANE.</strong> CRANE usa el Docker de tu
          computadora, así que tenés que iniciarlo ahí para usar la aplicación.
        </p>
        <Button size="sm" onClick={() => refetch()} disabled={isFetching}>
          Reintentar
        </Button>
      </div>
      <details>
        <summary>Cómo iniciarlo</summary>
        <ol>
          <li>Instalá Git y Docker Desktop, y abrí Docker.</li>
          <li>
            Ejecutá en una terminal:
            <pre>{`git clone ${BACKEND_REPOSITORY}.git\ncd Crane-Back\ndocker compose up -d --build`}</pre>
          </li>
          <li>Si el navegador pide acceso a la red local o a este dispositivo, permitilo.</li>
          <li>
            Si el aviso no desaparece, usá la copia local en{" "}
            <a href="http://localhost:3000">http://localhost:3000</a>.
          </li>
        </ol>
        <p>
          Dirección configurada: <code>{API_URL}</code> ·{" "}
          <a href={BACKEND_REPOSITORY} target="_blank" rel="noreferrer">
            Documentación
          </a>
        </p>
      </details>
    </section>
  );
}
