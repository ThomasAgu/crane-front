import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "@/app/auth/login/page";
import { getToken } from "@/app/services/JWTService";
import { PermissionsContext } from "@/context/PermissionContext";
import { stubApi } from "@/test/utils";
import LoginForm from "./LoginForm";
import SingUpForm from "./SingUpForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const session = {
  access_token: "token",
  token_type: "bearer",
  expiration_time: "2100-01-01T00:00:00Z",
};
const refreshPermissions = vi.fn(async () => {});

function show(form: React.ReactNode) {
  render(
    <PermissionsContext.Provider
      value={{ permissions: [], roles: [], hasPermission: () => false, loading: false, refreshPermissions }}
    >
      {form}
    </PermissionsContext.Provider>,
  );
}

beforeEach(() => {
  push.mockClear();
  refreshPermissions.mockClear();
});

describe("inicio de sesión", () => {
  const submit = async (email: string, password: string) => {
    if (email) await userEvent.type(screen.getByPlaceholderText("correousuario@gmail.com"), email);
    if (password) await userEvent.type(screen.getByPlaceholderText("*********"), password);
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
  };

  it("guarda la sesión, carga los permisos y entra", async () => {
    const calls = stubApi({ "POST /auth/login": session });
    show(<LoginForm />);
    await submit("ana@example.com", "clave");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/home"));
    expect(calls[0].body).toEqual({ email: "ana@example.com", password: "clave" });
    expect(getToken()).toBe("token");
    expect(refreshPermissions).toHaveBeenCalledOnce();
  });

  it("valida los campos antes de llamar a la API", async () => {
    const calls = stubApi({});
    show(<LoginForm />);
    expect(screen.queryByText("Este campo es obligatorio")).not.toBeInTheDocument();
    await submit("", "");
    expect(screen.getAllByText("Este campo es obligatorio")).toHaveLength(2);
    await submit("ana", "clave");
    expect(screen.getByText("El correo electrónico no tiene un formato válido")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it.each([
    ["las credenciales son incorrectas", Response.json({ detail: "x" }, { status: 401 }), "Nombre de usuario o contraseña incorrectos"],
    ["no hay backend", new TypeError("Failed to fetch"), "No se pudo conectar con el backend de CRANE."],
  ])("avisa cuando %s y permite reintentar", async (_name, answer, message) => {
    stubApi({ "POST /auth/login": answer });
    show(<LoginForm />);
    await submit("ana@example.com", "clave");
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(localStorage.getItem("access_token")).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "Iniciar Sesión" })).toBeEnabled());
    await userEvent.type(screen.getByPlaceholderText("*********"), "2");
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it("oculta el acceso con Google si no está configurado", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    show(<LoginPage />);
    expect(screen.getByRole("button", { name: "Iniciar Sesión" })).toBeInTheDocument();
    expect(screen.queryByText("Iniciar sesión con Google")).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});

describe("registro", () => {
  const fill = async (repeated: string) => {
    const [password, confirmation] = screen.getAllByPlaceholderText("********");
    await userEvent.type(screen.getByPlaceholderText("correousuario@gmail.com"), "ana@example.com");
    await userEvent.type(screen.getByPlaceholderText("Nombre de usuario"), "Ana");
    await userEvent.type(password, "clave");
    await userEvent.type(confirmation, repeated);
    await userEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  };

  it("crea la cuenta y entra", async () => {
    const calls = stubApi({ "POST /auth/register": session });
    show(<SingUpForm />);
    await fill("clave");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/home"));
    expect(calls[0].body).toMatchObject({ email: "ana@example.com", full_name: "Ana", password: "clave" });
  });

  it("exige que las contraseñas coincidan", async () => {
    const calls = stubApi({});
    show(<SingUpForm />);
    await fill("otra");
    expect(screen.getByText("Las contraseñas deben ser iguales")).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it("muestra el error de la API", async () => {
    stubApi({ "POST /auth/register": Response.json({ detail: "Email already registered" }, { status: 400 }) });
    show(<SingUpForm />);
    await fill("clave");
    expect(await screen.findByText("Email already registered")).toBeInTheDocument();
  });
});
