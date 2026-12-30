import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RepositoryService } from "@/lib/api/repositoryService";
import type { onHoldRepositoryDto, RepositoryDto } from "@/lib/dto/RepositoryDto";
import type { SortType } from "@/lib/types/SortType";
import { parseApiDate } from "@/lib/dates";
import { animateLayout } from "@/lib/animateLayout";

export function useStore() {
  const router = useRouter();
  const [storeItems, setStoreItems] = useState<RepositoryDto[]>([]);
  const [onHoldStoreItems, setOnHoldStoreItems] = useState<onHoldRepositoryDto[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [sort, setSort] = useState<SortType>("best_rated");
  const [onlyFavourites, setOnlyFavourites] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedDockerImages, setSelectedDockerImages] = useState<string[]>([]);
  const [isDockerFilterOpen, setIsDockerFilterOpen] = useState(false);
  const [showPending, setShowPending] = useState(false);

  const fetchRepositories = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const repositories = await RepositoryService.getRepositories();
      setStoreItems(repositories.filter((repository) => repository.state === "approved"));
      setOnHoldStoreItems(repositories.filter((repository) => repository.state === "pending"));
    } catch (error) {
      console.error("Error al cargar las aplicaciones:", error);
      setLoadError(error instanceof Error ? error.message : "Error desconocido.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRepositories();
  }, [fetchRepositories]);

  const allDockerImages = useMemo(() => {
    const images = new Set<string>();
    storeItems.forEach((item) => {
      item.services?.split(",").forEach((service) => {
        if (service.trim()) images.add(service.trim());
      });
    });
    return Array.from(images).sort();
  }, [storeItems]);

  const displayedItems = useMemo(() => {
    if (showPending) {
      return onHoldStoreItems.filter((item) =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()),
      );
    }

    let filtered = storeItems.filter((item) =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) && (!onlyFavourites || item.is_favourite),
    );

    if (selectedDockerImages.length > 0) {
      filtered = filtered.filter((item) => {
        const appImages = item.services.split(",").map((service) => service.trim());
        return selectedDockerImages.every((image) => appImages.includes(image));
      });
    }

    switch (sort) {
      case "best_rated":
        filtered.sort((a, b) => b.votes - a.votes);
        break;
      case "favourites":
        filtered.sort((a, b) => b.favourites - a.favourites);
        break;
      case "downloads":
        filtered.sort((a, b) => b.downloads - a.downloads);
        break;
      case "newest":
        filtered.sort((a, b) => parseApiDate(b.created_at).getTime() - parseApiDate(a.created_at).getTime() || b.id - a.id);
        break;
    }

    return filtered;
  }, [onHoldStoreItems, onlyFavourites, searchTerm, selectedDockerImages, showPending, sort, storeItems]);

  const updateItemInList = useCallback((updatedItem: RepositoryDto) => {
    setStoreItems((currentItems) =>
      currentItems.map((item) => item.id === updatedItem.id ? updatedItem : item),
    );
  }, []);

  /** Muestra el cambio antes de que responda la API, y lo deshace si falla. */
  const updateOptimistically = useCallback(async (
    id: number, change: (item: RepositoryDto) => Partial<RepositoryDto>, request: () => Promise<RepositoryDto>,
  ) => {
    const previous = storeItems.find((item) => item.id === id);
    if (!previous) return;
    updateItemInList({ ...previous, ...change(previous) });
    try {
      updateItemInList(await request());
    } catch (error) {
      updateItemInList(previous);
      throw error;
    }
  }, [storeItems, updateItemInList]);

  const handleVote = useCallback((appId: number, type: "up" | "down") => updateOptimistically(appId, (item) => {
    const current = Number(item.is_voted_positive ?? false) - Number(item.is_voted_negative ?? false);
    const chosen = type === "up" ? 1 : -1;
    const next = current === chosen ? 0 : chosen;
    return { votes: item.votes + next - current, is_voted_positive: next === 1, is_voted_negative: next === -1 };
  }, () => type === "up"
    ? RepositoryService.voteUpRepository(appId.toString())
    : RepositoryService.voteDownRepository(appId.toString())), [updateOptimistically]);

  const handleToggleFavorite = useCallback((appId: number) => updateOptimistically(appId, (item) => ({
    is_favourite: !item.is_favourite, favourites: item.favourites + (item.is_favourite ? -1 : 1),
  }), () => RepositoryService.favouriteRepository(appId.toString())), [updateOptimistically]);

  const handleDownload = useCallback(async (appId: number) => {
    const updatedItem = await RepositoryService.downloadRepository(appId.toString());
    updateItemInList(updatedItem);
    router.push("/laboratory/");
  }, [router, updateItemInList]);

  const handleViewDetails = useCallback((repositoryId: number) => {
    router.push(`/store/${repositoryId}`);
  }, [router]);

  const handleApprove = useCallback(async (appId: number) => {
    const updatedItem = await RepositoryService.approveRepository(appId.toString());
    await animateLayout(() => {
      setOnHoldStoreItems((currentItems) => currentItems.filter((item) => item.id !== appId));
      setStoreItems((currentItems) => [...currentItems, updatedItem]);
    });
  }, []);

  const handleReject = useCallback(async (appId: number, message: string) => {
    await RepositoryService.rejectRepository(appId.toString(), message);
    await animateLayout(() => {
      setOnHoldStoreItems((currentItems) => currentItems.filter((item) => item.id !== appId));
    });
  }, []);

  const handleDeleteRepository = useCallback(async (repositoryId: number) => {
    await RepositoryService.deleteRepository(repositoryId.toString());
    await animateLayout(() => {
      setStoreItems((currentItems) => currentItems.filter((item) => item.id !== repositoryId));
      setOnHoldStoreItems((currentItems) => currentItems.filter((item) => item.id !== repositoryId));
    });
  }, []);

  return {
    allDockerImages,
    displayedItems,
    fetchRepositories,
    onlyFavourites,
    handleApprove,
    handleDownload,
    handleDeleteRepository,
    handleReject,
    handleToggleFavorite,
    handleViewDetails,
    handleVote,
    isDockerFilterOpen,
    loadError,
    loading,
    pendingCount: onHoldStoreItems.length,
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
  };
}