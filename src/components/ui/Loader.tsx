import { LoaderCircle } from 'lucide-react';

interface LoaderProps {
  loading?: boolean;
  width?: number;
}

export default function Loader({ loading, width = 20 }: LoaderProps) {
  if (!loading) return null;
  return <LoaderCircle size={width} className="animate-spin text-blue-600" role="status" aria-label="Cargando" />;
}
