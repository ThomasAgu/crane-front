import { useCallback, useState } from 'react';
import { UserService } from '@/lib/api/userService';
import type { UserDataDto } from '@/lib/dto/UserDto';

export function useUsers() {
  const [allUsers, setAllUsers] = useState<UserDataDto[]>([]);

  const fetchAllUsers = useCallback(async () => {
    try {
      const users = await UserService.getAll();
      setAllUsers(users);
      return users;
    } catch (requestError) {
      console.error('Error loading users:', requestError);
      return [];
    }
  }, []);

  return { allUsers, fetchAllUsers };
}
