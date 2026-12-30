'use client'

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { UserService } from '@/lib/api/userService';
import { UserDataDto } from '@/lib/dto/UserDto';
import Field from '@/components/ui/Field';
import styles from './UserInviteInput.module.css';

interface UserInviteInputProps {
  selectedUsers: UserDataDto[];
  onAddUser: (user: UserDataDto) => void;
  onRemoveUser: (userId: number) => void;
  label?: string;
  placeholder?: string;
}

export default function UserInviteInput({
  selectedUsers,
  onAddUser,
  onRemoveUser,
  label = 'Invitar usuarios',
  placeholder = 'Buscá por nombre o email...',
}: UserInviteInputProps) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserDataDto[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    UserService.getAll()
      .then(setUsers)
      .catch((err) => {
        console.error('Error loading users:', err);
        setError('No se pudieron cargar los usuarios');
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !event.composedPath().includes(wrapperRef.current)) setIsOpen(false);
    };

    // Con mousedown, la lista se cerraría antes de soltar el botón y lo movería: el clic se perdería.
    // En captura, porque Modal no deja que el clic llegue a document.
    document.addEventListener('click', handleClickOutside, true);
    return () => document.removeEventListener('click', handleClickOutside, true);
  }, []);

  const search = query.trim().toLowerCase();
  const suggestions = users.filter((user) =>
    !selectedUsers.some((selected) => selected.id === user.id)
    && [user.email, user.full_name, user.username].some((text) => text?.toLowerCase().includes(search))
  );

  const handleAddUser = (user: UserDataDto) => {
    onAddUser(user);
    setQuery('');
    // El foco abre la lista, así que se cierra después.
    inputRef.current?.focus();
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} onKeyDown={handleKeyDown}>
      <Field label={label} error={error}>
        {({ className, ...control }) => (
          <div className={`${className} ${styles.inputWrapper}`}>
            {selectedUsers.map((user) => (
              <span key={user.id} className={styles.tag}>
                {user.full_name || user.email}
                <button
                  type="button"
                  onClick={() => onRemoveUser(user.id)}
                  aria-label={`Quitar a ${user.full_name || user.email}`}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </span>
            ))}
            <input
              {...control}
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              placeholder={placeholder}
              autoComplete="off"
            />
          </div>
        )}
      </Field>

      {isOpen && !error && (
        <div className={styles.suggestions}>
          {isLoading ? <p>Cargando usuarios…</p>
            : suggestions.length === 0 ? <p>{search ? 'No se encontraron usuarios' : 'No hay más usuarios disponibles'}</p>
              : (
                <ul>
                  {suggestions.map((user) => (
                    <li key={user.id}>
                      <button type="button" onClick={() => handleAddUser(user)}>
                        <strong>{user.full_name || user.username}</strong>
                        <span>{user.email}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
        </div>
      )}
    </div>
  );
}
