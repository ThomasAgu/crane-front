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
  placeholder = 'Busca por nombre o email...',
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
      if (!wrapperRef.current?.contains(event.target as Node)) setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const search = query.trim().toLowerCase();
  const suggestions = users.filter((user) =>
    !selectedUsers.some((selected) => selected.id === user.id)
    && [user.email, user.full_name, user.username].some((text) => text?.toLowerCase().includes(search))
  );

  const handleAddUser = (user: UserDataDto) => {
    onAddUser(user);
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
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
