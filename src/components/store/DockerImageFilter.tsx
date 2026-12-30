import React, { useState } from 'react';
import { X, Search } from 'lucide-react';
import Button from "@/components/ui/Button";
import styles from './DockerImageFilter.module.css';

interface DockerImageFilterProps {
  allImages: string[]; 
  selectedImages: string[]; 
  onSelectionChange: (selected: string[]) => void;
  onClose: () => void; 
}

const DockerImageFilter: React.FC<DockerImageFilterProps> = ({
  allImages,
  selectedImages,
  onSelectionChange,
  onClose
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const handleToggle = (image: string) => {
    const isSelected = selectedImages.includes(image);
    const newSelection = isSelected
      ? selectedImages.filter(i => i !== image)
      : [...selectedImages, image];
    
    onSelectionChange(newSelection);
  };

  // Filtramos la lista según lo que escriba el usuario
  const filteredImages = allImages.filter(image =>
    image.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={styles.dockerFilterDropdown}>
      {/* Header del Dropdown */}
      <div className={styles.dropdownHeader}>
        <h5 className={styles.filterTitle}>Tecnologías</h5>
        <Button variant="ghost" size="sm" iconOnly onClick={onClose} aria-label="Cerrar">
          <X size={16} />
        </Button>
      </div>

      {/* Buscador interno interactivo */}
      <div className={styles.searchBoxContainer}>
        <Search size={14} className={styles.searchInlineIcon} />
        <input 
          type="text" 
          placeholder="Buscar tecnología"
          aria-label="Buscar tecnología"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className={styles.miniSearchInput}
        />
      </div>

      {/* Lista de Checkboxes con scroll refinado */}
      <div className={styles.checkboxList}>
        {filteredImages.length > 0 ? (
          filteredImages.map(image => {
            const isChecked = selectedImages.includes(image);
            return (
              <label 
                key={image} 
                className={`${styles.checkboxLabel} ${isChecked ? styles.labelChecked : ''}`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => handleToggle(image)}
                  className={styles.checkboxInput}
                />
                <span className={styles.imageName}>{image}</span>
              </label>
            );
          })
        ) : (
          <div className={styles.noImagesFound}>No se encontraron tecnologías</div>
        )}
      </div>

      {/* Acciones inferiores */}
      <div className={styles.filterActions}>
        <Button
          variant="ghost" size="sm"
          onClick={() => onSelectionChange([])} 
          disabled={selectedImages.length === 0}
        >
          Limpiar {selectedImages.length > 0 && `(${selectedImages.length})`}
        </Button>
        <Button size="sm" onClick={onClose}>
          Aplicar
        </Button>
      </div>
    </div>
  );
};

export default DockerImageFilter;