'use client';

import { ReactNode, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation'; 
import Image from 'next/image';
import { Menu } from 'lucide-react';
import logotinywhite from "@/assets/logoTinyWhite.svg";
import labs from "@/assets/labs.svg";
import home from "@/assets/home.svg";
import store from "@/assets/store.svg";
import labs_active from "@/assets/labs_active.svg";
import home_active from "@/assets/home_active.svg";
import store_active from "@/assets/store_active.svg";
import documentation from "@/assets/documentation.svg";
import documentation_active from "@/assets/documentation_active.svg";
import user from "@/assets/user.svg";
import user_active from "@/assets/user_active.svg";
import groups from "@/assets/groups.svg";
import groups_active from "@/assets/groups_active.svg";
import { usePermissions } from '@/hooks/usePermissions';
import NavItem from './NavItem';
import { RequirePermission } from "./RequirePermission";
import { NotificationProvider } from "@/context/NotificationContext";
import NotificationBell from "./NotificationBell";
import ProfileDropdown from './ProfileComponent';
import styles from "./NavBar.module.css"
import { removeToken } from "@/lib/session/JWTService";


interface PrivateLayoutProps {
  children: ReactNode;
}

const PrivateLayoutContent = ({ children }: PrivateLayoutProps) => {
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const { refreshPermissions } = usePermissions();

  useEffect(() => {
    if (!expanded) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [expanded]);

  const handleLogout = async () => {
    removeToken();
    await refreshPermissions();     
    router.push("/auth/login");
  };

  return (
    <div className="md:flex">
      <header className="navBar sticky top-0 flex h-14 items-center gap-3 px-3 text-white md:hidden">
        <button
          type="button"
          aria-label="Abrir el menú"
          aria-expanded={expanded}
          aria-controls="main-menu"
          onClick={() => setExpanded(true)}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-white/10"
        >
          <Menu size={24} aria-hidden="true" />
        </button>
        <span className="text-lg tracking-widest">CRANE</span>
      </header>
      {expanded && (
        <div className="fixed inset-0 z-[998] bg-black/50 md:hidden" aria-hidden="true" onClick={() => setExpanded(false)} />
      )}
      <nav
        id="main-menu"
        aria-label="Principal"
        className={`
           fixed top-0 left-0 h-dvh
           navBar p-4 transition-all duration-300
          flex flex-col gap-4
      ${expanded ? "w-60" : "w-60 max-md:invisible max-md:-translate-x-full md:w-20"}
        `}
      >
        <button
          type="button"
          aria-label={expanded ? "Contraer el menú" : "Expandir el menú"}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className='flex row justify-between items-center w-full cursor-pointer shrink-0'
        >
          <Image src={logotinywhite} alt="" width={50} />
          {expanded && (
              <span className={styles.craneText}>CRANE</span>
          )}
        </button>

        <div className="w-full border white bg-white rounded shrink-0"></div>

        <div className="flex-1 flex flex-col gap-4 w-full overflow-y-auto no-scrollbar py-2">
          <NavItem href="/home" icon={home} iconActive={home_active} alt="Inicio" expanded={expanded} />
          
          <RequirePermission object="APPS" action="GET">
            <NavItem href="/laboratory" icon={labs} iconActive={labs_active} alt="Laboratorio" expanded={expanded} />
          </RequirePermission>
          
          <RequirePermission object="REPOSITORY" action="GET">
            <NavItem href="/store" icon={store} iconActive={store_active} alt="Repositorio" expanded={expanded} />
          </RequirePermission>
                    
          <RequirePermission object="PERMISSIONS" action="GET">
            <NavItem href="/users" icon={user} iconActive={user_active} alt="Administración" expanded={expanded}/>
          </RequirePermission>

          <RequirePermission object="GROUPS" action="GET">
            <NavItem href="/groups" icon={groups} iconActive={groups_active} alt="Grupos" expanded={expanded}/>
          </RequirePermission>
          
          <NavItem href="/docs" icon={documentation} iconActive={documentation_active} alt="Documentación" expanded={expanded}/>
        
        </div>


        <div className="flex flex-col gap-2 w-full mt-auto shrink-0">
          <NotificationBell expanded={expanded} />
          <ProfileDropdown expanded={expanded} handleLogout={handleLogout} />
        </div>  
      </nav>

      <main className={`min-w-0 flex-1 transition-all duration-300 ${expanded ? "md:ml-60" : "md:ml-20"}`}>
        {children}
      </main>
    </div>
  );
};

export default function PrivateLayout({ children }: PrivateLayoutProps) {
  return (
    <NotificationProvider>
      <PrivateLayoutContent>{children}</PrivateLayoutContent>
    </NotificationProvider>
  );
}
