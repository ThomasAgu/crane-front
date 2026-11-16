'use client';

import { ReactNode, useState } from 'react';
import { useRouter } from 'next/navigation'; 
import Image from 'next/image';
import logotinywhite from "../../public/logoTinyWhite.svg";
import labs from "../../public/labs.svg";
import home from "../../public/home.svg";
import store from "../../public/store.svg";
import labs_active from "../../public/labs_active.svg";
import home_active from "../../public/home_active.svg";
import store_active from "../../public/store_active.svg";
import documentation from "../../public/documentation.svg";
import documentation_active from "../../public/documentation_active.svg";
import user from "../../public/user.svg";
import user_active from "../../public/user_active.svg";
import groups from "../../public/groups.svg";
import groups_active from "../../public/groups_active.svg";
import { usePermissions } from '@/hooks/usePermissions';
import NavItem from './NavItem';
import { RequirePermission } from "../../components/layout/RequirePermission";
import { NotificationProvider } from "@/context/NotificationContext";
import NotificationBell from "./NotificationBell";
import ProfileDropdown from './ProfileComponent';
import styles from "./NavBar.module.css"
import { removeToken } from "@/app/services/JWTService";


interface PrivateLayoutProps {
  children: ReactNode;
}

const PrivateLayoutContent = ({ children }: PrivateLayoutProps) => {
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const { refreshPermissions } = usePermissions();

  const handleLogout = async () => {
    removeToken();
    await refreshPermissions();     
    router.push("/auth/login");
  };

  return (
    <div className="flex">
      <nav
        className={`
           fixed top-0 left-0 h-screen 
           navBar p-4 transition-all duration-300
          flex flex-col gap-4
      ${expanded ? "w-60" : "w-20"}
        `}
      >
        <div onClick={() => setExpanded(!expanded)} className='flex row justify-between items-center w-full cursor-pointer shrink-0'>
          <Image src={logotinywhite} alt="Logo tiny" width={50} />
          {expanded && (
              <p className={styles.craneText}>CRANE</p>
          )}
        </div>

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

      <main className={`
        flex-1 ml-${expanded ? "48" : "20"} 
        overflow-y-auto
        `}>        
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
