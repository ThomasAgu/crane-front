import type { ServiceDto } from './ServiceDto'
import type { AlertDto, AlertCreateDto } from './AlertDto'

export interface AppHostDto {
  name: string
  type: 'service' | 'traefik' | 'traefik-dashboard' | string
  container_port?: string | null
  url: string
}

export interface TraefikDto {
  url?: string | null
  dashboard_url?: string | null
  ports?: Record<string, Array<{ HostIp: string; HostPort: string }>> | null
}

export interface OperationFeedbackDto {
  status: string
  message: string
  checked_at?: string
}

export interface AppDto {
  id: number
  name: string
  services: ServiceDto[]
  hosts?: AppHostDto[] | null
  traefik?: TraefikDto | null
  environment?: Record<string, string> | null
  min_scale?: number | null
  current_scale?: number | null
  max_scale?: number | null
  force_stop?: boolean | null
  created_at: string 
  updated_at: string 
  deleted_at: string
  user_id: number
  status: string
  is_uploaded: boolean
  is_template: boolean
  repository_state?: 'pending' | 'approved' | 'rejected' | null
  repository_updated_at?: string | null
  operation_feedback?: OperationFeedbackDto[] | null
  alerts?: AlertDto[]
}

/** Aplicación publicada: la API oculta los valores de las variables de entorno. */
export type PublishedAppDto = Omit<
  AppDto,
  'status' | 'hosts' | 'traefik' | 'deleted_at' | 'repository_state' | 'repository_updated_at' | 'operation_feedback'
>

export interface CreateAppDto {
  name: string
  services?: ServiceDto[]
  hosts?: Array<string | Record<string, unknown>> | null
  environment?: Record<string, string> | null
  current_scale: number
  min_scale: number
  max_scale: number
  user_id: number
  is_template: boolean
  alerts?: AlertCreateDto[]
}

export interface StoreAppDto {
  id: number
  name: string
  services?: ServiceDto[] | null
  hosts?: Array<string | Record<string, unknown>> | null
  min_scale?: number | null
  current_scale?: number | null
  max_scale?: number | null
  created_at?: Date | Date
  updated_at?: string | Date
  user_id?: number | null
}

export interface StoreApp {
  id: number,
  app: StoreAppDto,
  description: string,
  votes_up: number,
  votes_down: number,
  favourites: number,
  isFavorite: boolean,
  downloads: number
}