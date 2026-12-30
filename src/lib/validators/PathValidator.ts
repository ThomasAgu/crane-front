import { Validator } from './ValidatorInterface' 

const containerPathPattern = /^(\/[A-Za-z0-9._-]+)+$/;

/** Ruta de un volumen dentro del contenedor. Las aplicaciones no pueden usar carpetas de la computadora. */
export const PathValidator: Validator = {
  isValid: (value: unknown): boolean =>
    typeof value === 'string' && containerPathPattern.test(value) && !value.split('/').some((part) => part === '.' || part === '..'),
  message: 'Escribí solo la ruta dentro del contenedor (ej.: /var/lib/mysql). No se pueden usar carpetas de la computadora.',
};