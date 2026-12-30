"use client";
import NavBar from "@/components/layout/NavBar";
import AppItem from "@/components/store/StoreItem";
import StoreControls from "@/components/store/StoreControls";
import styles from "@/components/store/store.module.css";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/ScreenState";
import { ArrowLeft, Check, Clock3, Library, Search, Star } from "lucide-react";
import type { onHoldRepositoryDto, RepositoryDto } from "@/lib/dto/RepositoryDto";
import { useStore } from "@/hooks/useStore";
import { RequirePermission } from "@/components/layout/RequirePermission";
import { PendingItem } from "@/components/store/PendingItem";
import Button from "@/components/ui/Button";
import { AlertSnackbar, useAlert } from "@/components/ui/AlertSnackbar";
import { animateLayout } from "@/lib/animateLayout";

export default function Store() {
  const {
    allDockerImages,
    displayedItems,
    fetchRepositories,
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
    onlyFavourites,
    pendingCount,
    searchTerm,
    selectedDockerImages,
    setOnlyFavourites,
    setIsDockerFilterOpen,
    setSearchTerm,
    setSelectedDockerImages,
    setShowPending,
    setSort,
    showPending,
    sort,
  } = useStore();
  const { alertState, showAlert, handleCloseAlert } = useAlert();

  const filtering = Boolean(searchTerm) || (!showPending && (onlyFavourites || selectedDockerImages.length > 0));
  const clearFilters = () => {
    setSearchTerm("");
    setSelectedDockerImages([]);
    setOnlyFavourites(false);
  };

  const notifyError = (title: string) => (error: unknown) =>
    showAlert(error instanceof Error ? error.message : "Intentalo de nuevo.", "error", title);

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

        <StoreControls
          search={searchTerm}
          onSearchChange={setSearchTerm}
          sort={sort}
          onSortChange={(next) => void animateLayout(() => setSort(next))}
          onlyFavourites={onlyFavourites}
          onOnlyFavouritesChange={(only) => void animateLayout(() => setOnlyFavourites(only))}
          images={allDockerImages}
          selectedImages={selectedDockerImages}
          onSelectedImagesChange={setSelectedDockerImages}
          imagesOpen={isDockerFilterOpen}
          onImagesOpenChange={setIsDockerFilterOpen}
          onlySearch={showPending}
        >
          <RequirePermission object="REPOSITORYMODERATOR" action="GET">
            <Button variant={pendingCount > 0 && !showPending ? "primary" : "secondary"} onClick={() => setShowPending((prev) => !prev)}>
              {showPending ? <ArrowLeft size={16} aria-hidden="true" /> : <Clock3 size={16} aria-hidden="true" />}
              {showPending ? "Volver al repositorio" : "Pendientes"}
              {pendingCount > 0 && !showPending && <span className={styles.count}>{pendingCount}</span>}
            </Button>
          </RequirePermission>
        </StoreControls>

        {loading ? (
          <LoadingState label="Cargando el repositorio…" shape="cards" />
        ) : loadError ? (
          <ErrorState title="No se pudo cargar el repositorio." detail={loadError} onRetry={fetchRepositories} />
        ) : displayedItems.length === 0 ? (
          filtering ? (
            <EmptyState
              icon={onlyFavourites ? <Star size={24} /> : <Search size={24} />}
              title={onlyFavourites && !searchTerm && selectedDockerImages.length === 0 ? "Todavía no guardaste favoritos" : "Ningún resultado coincide con la búsqueda"}
            >
              <Button variant="secondary" size="sm" onClick={clearFilters}>Quitar los filtros</Button>
            </EmptyState>
          ) : showPending ? (
            <EmptyState icon={<Check size={24} />} title="No hay solicitudes pendientes de revisión" />
          ) : (
            <EmptyState icon={<Library size={24} />} title="Todavía no hay publicaciones" description="Publicá una aplicación desde Inicio para compartirla con la comunidad." />
          )
        ) : (
          <div key={String(showPending)} className={`${styles.appList} enter`}>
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
                  onVote={(id, type) => void handleVote(id, type).catch(notifyError("No se pudo guardar tu voto"))}
                  onToggleFavorite={(id) => void handleToggleFavorite(id).catch(notifyError("No se pudo actualizar tus favoritos"))}
                  onDownload={(id) => handleDownload(id).catch(notifyError("No se pudo descargar la publicación"))}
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
