import apiRequest from "./apiClient";
import type { PublishedAppDto } from "@/lib/dto/AppDto";
import { RepositoryDto, CreateRepositoryDto } from "@/lib/dto/RepositoryDto";

//GET
const getRepositories = () => apiRequest<RepositoryDto[]>("/repository");

const getRepository = (id: string) => apiRequest<RepositoryDto>(`/repository/${id}`);

const getRepositoryApp = (id: string) => apiRequest<PublishedAppDto>(`/repository/${id}/app`);

//POST
const createRepository = (data: CreateRepositoryDto) =>
  apiRequest<RepositoryDto>("/repository", "POST", data);

const updateRepository = (data: CreateRepositoryDto) =>
  apiRequest<RepositoryDto>("/repository", "PATCH", data);

const voteUpRepository = (id: string) =>
  apiRequest<RepositoryDto>(`/repository/${id}/vote_up`, "POST");

const voteDownRepository = (id: string) =>
  apiRequest<RepositoryDto>(`/repository/${id}/vote_down`, "POST");

const favouriteRepository = (id: string) =>
  apiRequest<RepositoryDto>(`/repository/${id}/favourite`, "POST");

const downloadRepository = (id: string) =>
  apiRequest<RepositoryDto>(`/repository/${id}/download`, "POST");

const approveRepository = (id: string) =>
  apiRequest<RepositoryDto>(`/repository/${id}/approve`, "POST");

const rejectRepository = (id: string, message: string) =>
  apiRequest<RepositoryDto>(`/repository/${id}/reject`, "POST", { message });

//DELETE
const deleteRepository = (id: string) =>
  apiRequest<RepositoryDto>(`/repository/${id}`, "DELETE");

export const RepositoryService = {
  getRepositories,
  getRepository,
  getRepositoryApp,
  createRepository,
  updateRepository,
  voteUpRepository,
  voteDownRepository,
  favouriteRepository,
  downloadRepository,
  approveRepository,
  rejectRepository,
  deleteRepository
}