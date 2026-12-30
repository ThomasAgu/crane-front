"use client";

import { useState } from "react";
import styles from "@/components/users/users.module.css";
import NavBar from "@/components/layout/NavBar";
import RolesPanel from "@/components/users/RolesPanel";
import { RolePermissionsTable } from "@/components/users/RolePermissionTable";
import { UserTable } from "@/components/users/UsersTable";
import { useAlert, AlertSnackbar } from "@/components/ui/AlertSnackbar";
import { ErrorState, LoadingState } from "@/components/ui/ScreenState";
import Tabs from "@/components/ui/Tabs";
import { useAdminPanel } from "@/hooks/useAdminPanel";

type Tab = "users" | "roles" | "permissions";

export default function UsersPage() {
  const { alertState, showAlert, handleCloseAlert } = useAlert();
  const {
    canDeleteRole, fetchUsers, handleCreateRole, handleDeleteRole, loadError, loadPanel, loading, newRole, roles, setNewRole, users,
  } = useAdminPanel(showAlert);
  const [tab, setTab] = useState<Tab>("users");
  const [roleId, setRoleId] = useState<number | null>(null);
  const [pendingChanges, setPendingChanges] = useState(false);

  return (
    <NavBar>
      <main className={styles.page}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>CRANE · ADMINISTRACIÓN</p>
          <h1 className={styles.title}>Usuarios y permisos</h1>
          <p className={styles.subtitle}>Decidí quién entra a CRANE y qué puede hacer.</p>
        </header>

        {loading ? (
          <LoadingState label="Cargando usuarios y roles…" shape="list" />
        ) : loadError ? (
          <ErrorState title="No se pudieron cargar los usuarios y roles." detail={loadError} onRetry={loadPanel} />
        ) : (
          <Tabs<Tab>
            label="Administración"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "users", label: "Usuarios", count: users.length },
              { id: "roles", label: "Roles", count: roles.length },
              { id: "permissions", label: "Permisos" },
            ]}
          >
            {tab === "users" && <UserTable users={users} roles={roles} fetchUsers={fetchUsers} onShowAlert={showAlert} />}
            {tab === "roles" && (
              <RolesPanel
                roles={roles}
                users={users}
                newRole={newRole}
                onNewRoleChange={setNewRole}
                onCreate={handleCreateRole}
                onDelete={handleDeleteRole}
                canDelete={canDeleteRole}
                onShowPermissions={(id) => {
                  setRoleId(id);
                  setTab("permissions");
                }}
              />
            )}
            {tab === "permissions" && (
              <RolePermissionsTable
                roles={roles}
                roleId={roleId}
                onRoleChange={setRoleId}
                pendingChanges={pendingChanges}
                onPendingChange={setPendingChanges}
                onShowAlert={showAlert}
              />
            )}
          </Tabs>
        )}
        {pendingChanges && tab !== "permissions" && (
          <p className={styles.reminder} role="status">
            Hay permisos sin aplicar.{" "}
            <button type="button" onClick={() => setTab("permissions")}>Ir a Permisos</button>
          </p>
        )}
        <AlertSnackbar alertState={alertState} handleCloseAlert={handleCloseAlert} />
      </main>
    </NavBar>
  );
}
