"use client";

import React, { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import CraneLoader from "./CraneLoader";

interface CreationModalProps {
  open: boolean;
}

const steps = [
  "Validando configuración...",
  "Generando el docker-compose.yml...",
  "Preparando entorno Docker...",
  "Descargando imágenes desde Docker Hub...",
  "Creando contenedores...",
  "Iniciando servicios...",
  "Verificando servicios...",
  "Finalizando configuración...",
];

export default function CreationModal({ open }: CreationModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setCurrentIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev < steps.length - 1) {
          return prev + 1;
        }
        return prev;
      });
    }, 2500);

    return () => clearInterval(interval);
  }, [open]);

  if (!open) return null; // Descomenta esto para que se oculte cuando 'open' sea false

  return (
    <Modal title="Creando aplicación" size="md" hideHeader>
      <div className="flex flex-col items-center gap-5 px-2 pt-7">
        <CraneLoader 
          loading={true}
          text="Creando aplicación"
          subtext={steps[currentIndex]}
          className="w-full"
        />
      </div>
    </Modal>
  );
}