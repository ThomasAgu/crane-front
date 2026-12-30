"use client";
import React from "react";
import NavBar from "@/components/layout/NavBar";
import AppItem from "@/components/store/StoreItem";
import type { FilterType } from "@/lib/types/FilterType";
import DockerImageFilter from "@/components/store/DockerImageFilter";
import styles from "@/components/store/store.module.css";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/ScreenState";
import {
  ArrowLeft,
  Check,
  Clock3,
  Download,
  Heart,
  Library,
  Search,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import type { onHoldRepositoryDto, RepositoryDto } from "@/lib/dto/RepositoryDto";
import { useStore } from "@/hooks/useStore";
import { RequirePermission } from "@/components/layout/RequirePermission";
import { PendingItem } from "@/components/store/PendingItem";
import Button from "@/components/ui/Button";
import { AlertSnackbar, useAlert } from "@/components/ui/AlertSnackbar";

const FilterBar: React.FC<{
  currentFilter: FilterType;
  onFilterChange: (f: FilterType) => void;
  onDockerFilterClick: () => void;
  isDockerFilterActive: boolean;
  isDockerFilterOpen: boolean;
  activeFilterCount: number;
  isShowPending: boolean;
}> = ({
  currentFilter,
  onFilterChange,
  onDockerFilterClick,
  isDockerFilterActive,
  isDockerFilterOpen,
  activeFilterCount,
  isShowPending,
}) => {
  const filters: { label: string; value: FilterType; icon: React.ReactNode }[] = [
    { label: "Mejor valoradas", value: "best_rated", icon: <Star size={15} /> },
    { label: "Favoritos", value: "favourites", icon: <Heart size={15} /> },
    { label: "Más descargadas", value: "downloads", icon: <Download size={15} /> },
  ];
  if (isShowPending) return null;

  return (
    <div className={styles.filterBar} role="group" aria-label="Ordenar repositorios">
      {filters.map((filter) => (
        <button
          type="button"
          key={filter.value}
          onClick={() => onFilterChange(filter.value)}
          className={currentFilter === filter.value ? styles.activeFilter : ""}
          aria-pressed={currentFilter === filter.value}
        >
          {filter.icon}
          {filter.label}
        </button>
      ))}
      <button
        type="button"
        onClick={onDockerFilterClick}
        className={`${styles.dockerImagesButton} ${isDockerFilterActive ? styles.activeDockerFilter : ""}`}
        aria-pressed={isDockerFilterActive}
        aria-expanded={isDockerFilterOpen}
      >
        <SlidersHorizontal size={15} />
        Imágenes
        {activeFilterCount > 0 && (
          <span className={styles.filterCount}>{activeFilterCount}</span>
        )}
      </button>
    </div>
  );
};

export default function Store() {
  const {
    allDockerImages,
    displayedItems,
    fetchRepositories,
    filterType,
    handleApprove: approveRepository,
    handleDownload,
    handleDeleteRepository,
    handleReject: rejectRepository,
    handleToggleFavorite,
    handleViewDetails,
    handleVote,
    isDockerFilterOpen,
    loadError,
    loading,
    pendingCount,
    searchTerm,
    selectedDockerImages,
    setFilterType,
    setIsDockerFilterOpen,
    setSearchTerm,
    setSelectedDockerImages,
    setShowPending,
    showPending,
  } = useStore();
  const { alertState, showAlert, handleCloseAlert } = useAlert();

  const filtering = Boolean(searchTerm) || (!showPending && selectedDockerImages.length > 0);
  const clearFilters = () => {
    setSearchTerm("");
    setSelectedDockerImages([]);
  };

  const handleApprove = async (repositoryId: number) => {
    try {
      await approveRepository(repositoryId);
      showAlert("La publicación ya está disponible en el repositorio.", "success", "Publicación aprobada");
    } catch (error) {
      showAlert(error instanceof Error ? error.message : "Intentalo de nuevo.", "error", "No se pudo aprobar la publicación");
    }
  };

  const handleReject = async (repositoryId: number, message: string) => {
    await rejectRepository(repositoryId, message);
    showAlert("El repositorio fue rechazado.", "success", "Rechazo enviado");
  };

  const handleDelete = async (repositoryId: number) => {
    try {
      await handleDeleteRepository(repositoryId);
      showAlert("El repositorio fue eliminado correctamente.", "success", "Repositorio eliminado");
    } catch (error) {
      showAlert(
        error instanceof Error ? error.message : "No se pudo eliminar el repositorio.",
        "error",
        "Error al eliminar"
      );
    }
  };

  return (
    <NavBar>
      <main className={styles.mainContent}>
        <header className={styles.storeHeader}>
          <div>
            <p className={styles.storeEyebrow}>CRANE · COMUNIDAD</p>
            <h1 className={styles.storeTitle}>Repositorio</h1>
            <p className={styles.storeDescription}>
              Descubrí y compartí aplicaciones y plantillas listas para usar.
            </p>
          </div>
        </header>

        <div className={styles.controls}>
          <div className={styles.searchInputContainer}>
            <span className={styles.searchIcon} aria-hidden="true">
              <Search size={20} />
            </span>
            <input
              type="text"
              placeholder="Buscar aplicación por nombre..."
              aria-label="Buscar aplicación por nombre"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          <div className={styles.dockerFilterWrapper}>
            <FilterBar
              currentFilter={filterType}
              onFilterChange={setFilterType}
              onDockerFilterClick={() => setIsDockerFilterOpen((prev) => !prev)}
              isDockerFilterActive={selectedDockerImages.length > 0}
              isDockerFilterOpen={isDockerFilterOpen}
              activeFilterCount={selectedDockerImages.length}
              isShowPending={showPending}
            />

            {!showPending && isDockerFilterOpen && (
              <DockerImageFilter
                allImages={allDockerImages}
                selectedImages={selectedDockerImages}
                onSelectionChange={setSelectedDockerImages}
                onClose={() => setIsDockerFilterOpen(false)}
              />
            )}
          </div>

          <RequirePermission object="REPOSITORYMODERATOR" action="GET">
            <Button
              variant="secondary"
              onClick={() => setShowPending((prev) => !prev)}
              aria-pressed={showPending}
            >
              {showPending ? <ArrowLeft size={16} /> : <Clock3 size={16} />}
              {showPending ? "Volver al repositorio" : "Pendientes"}
              {pendingCount > 0 && !showPending && (
                <span className={styles.pendingCount}>
                  {pendingCount}
                </span>
              )}
            </Button>
          </RequirePermission>
        </div>

        <hr className={styles.divider} />
        {loading ? (
          <LoadingState label="Cargando el repositorio…" />
        ) : loadError ? (
          <ErrorState title="No se pudo cargar el repositorio." detail={loadError} onRetry={fetchRepositories} />
        ) : displayedItems.length === 0 ? (
          filtering ? (
            <EmptyState icon={<Search size={24} />} title="Ningún resultado coincide con la búsqueda">
              <Button variant="secondary" size="sm" onClick={clearFilters}>Quitar los filtros</Button>
            </EmptyState>
          ) : showPending ? (
            <EmptyState icon={<Check size={24} />} title="No hay solicitudes pendientes de revisión" />
          ) : (
            <EmptyState icon={<Library size={24} />} title="Todavía no hay publicaciones" description="Publicá una aplicación desde Inicio para compartirla con la comunidad." />
          )
        ) : (
          <div className={styles.appList}>
            {displayedItems.map((item) => {
              if (showPending) {
                return (
                  <PendingItem
                    key={item.id}
                    item={item as onHoldRepositoryDto}
                    onApprove={handleApprove}
                    onReject={handleReject}
                    onViewDetails={handleViewDetails}
                  />
                );
              }
              return (
                <AppItem
                  key={item.id}
                  item={item as RepositoryDto}
                  onVote={handleVote}
                  onToggleFavorite={handleToggleFavorite}
                  onDownload={handleDownload}
                  onViewDetails={handleViewDetails}
                  onDelete={handleDelete}
                />
              );
            })}
          </div>
        )}
        <AlertSnackbar
          alertState={alertState}
          handleCloseAlert={handleCloseAlert}
          global
        />
      </main>
    </NavBar>
  );
}
