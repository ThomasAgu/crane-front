export interface ServiceDto {
  name: string
  image: string
  command?: string | null
  ports?: string[]
  volumes?: Array<VolumeDto | string>
  networks?: Array<NetworkDto | string>
  labels?: string[]
  environment?: Record<string, string>
  restart_policy?: string;
  resources?: ResourcesDto | null
  startupScripts?: StartupScript[]
  startup_scripts?: StartupScript[]
}

interface ResourceLimitsDto {
  cpus?: string | null
  memory?: string | null
}

export interface ResourcesDto {
  limits?: ResourceLimitsDto | null
  /** Hasta dónde puede subir los límites una alerta. */
  max?: ResourceLimitsDto | null
}

export interface VolumeDto {
  path: string
}

export interface NetworkDto {
  name: string
  driver?: string | null
  address?: string | null
  mask?: number | string | null
  gateway?: string | null
}

export interface StartupScript {
  name: string
  content: string
  type: string
}
