import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

interface AdvancedSettingsProps {
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/** Ajustes plegables: cerrados, no se puede llegar a sus campos con el teclado. */
export default function AdvancedSettings({ open, onToggle, children }: AdvancedSettingsProps) {
  return (
    <div className="border-t border-gray-200 pt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center gap-1.5 rounded-md py-2 text-sm font-semibold text-gray-700 hover:text-blue-700"
      >
        <ChevronRight size={16} aria-hidden="true" className={`transition-transform ${open ? "rotate-90" : ""}`} />
        Ajustes avanzados
      </button>
      <div
        inert={!open}
        className={`grid transition-all duration-300 ease-in-out ${open ? "mt-2 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden">
          <div className="space-y-4 p-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
