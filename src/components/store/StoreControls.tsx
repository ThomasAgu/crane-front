import type { ReactNode } from "react";
import { Boxes, Search, Star } from "lucide-react";
import Button from "@/components/ui/Button";
import { controlClass } from "@/components/ui/Field";
import type { SortType } from "@/lib/types/SortType";
import DockerImageFilter from "./DockerImageFilter";
import styles from "./store.module.css";

const SORTS: { value: SortType; label: string }[] = [
  { value: "best_rated", label: "Mejor valoradas" },
  { value: "downloads", label: "Más descargadas" },
  { value: "favourites", label: "Más guardadas" },
  { value: "newest", label: "Más nuevas" },
];

interface StoreControlsProps {
  search: string;
  onSearchChange: (search: string) => void;
  sort: SortType;
  onSortChange: (sort: SortType) => void;
  onlyFavourites: boolean;
  onOnlyFavouritesChange: (only: boolean) => void;
  images: string[];
  selectedImages: string[];
  onSelectedImagesChange: (images: string[]) => void;
  imagesOpen: boolean;
  onImagesOpenChange: (open: boolean) => void;
  /** Los pendientes solo se pueden buscar por nombre. */
  onlySearch: boolean;
  children: ReactNode;
}

export default function StoreControls({
  search, onSearchChange, sort, onSortChange, onlyFavourites, onOnlyFavouritesChange,
  images, selectedImages, onSelectedImagesChange, imagesOpen, onImagesOpenChange, onlySearch, children,
}: StoreControlsProps) {
  return (
    <div className={styles.controls}>
      <div className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          className={controlClass}
          placeholder="Buscar por nombre"
          aria-label="Buscar aplicación por nombre"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      {!onlySearch && (
        <>
          <Button variant="secondary" aria-pressed={onlyFavourites} className={styles.filter} onClick={() => onOnlyFavouritesChange(!onlyFavourites)}>
            <Star size={16} fill={onlyFavourites ? "currentColor" : "none"} aria-hidden="true" />
            Mis favoritos
          </Button>
          <div className={styles.images}>
            <Button
              variant="secondary"
              aria-expanded={imagesOpen}
              aria-pressed={selectedImages.length > 0}
              className={styles.filter}
              onClick={() => onImagesOpenChange(!imagesOpen)}
            >
              <Boxes size={16} aria-hidden="true" />
              Tecnologías
              {selectedImages.length > 0 && <span className={styles.count}>{selectedImages.length}</span>}
            </Button>
            {imagesOpen && (
              <DockerImageFilter
                allImages={images}
                selectedImages={selectedImages}
                onSelectionChange={onSelectedImagesChange}
                onClose={() => onImagesOpenChange(false)}
              />
            )}
          </div>
          <label className={styles.sort}>
            <span>Ordenar por</span>
            <select className={controlClass} value={sort} onChange={(event) => onSortChange(event.target.value as SortType)}>
              {SORTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </>
      )}
      {children}
    </div>
  );
}
