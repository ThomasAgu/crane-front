import { describe, expect, it, test } from "vitest";
import type { AlertCreateDto } from "@/lib/dto/AlertDto";
import type { CreateAppDto } from "@/lib/dto/AppDto";
import type { ServiceDto } from "@/lib/dto/ServiceDto";
import { validateAppConfiguration } from "./AppConfigurationValidator";
import { emailValidator } from "./EmailValidator";
import { ipv4Validator, maskValidator } from "./Ipv4Validator";
import { matchPasswordValidator } from "./MatchPasswordValidator";
import { PathValidator } from "./PathValidator";
import { isValidPortList, portsValidator } from "./PortsValidator";
import { prometheusExpressionValidator } from "./PrometheusExpressionValidator";
import { requiredValidator } from "./RequiredValidator";

const cases = [
  {
    name: "email", validator: emailValidator,
    valid: ["ana@example.com", " ana@example.com "],
    invalid: ["", "ana", "ana@example", "a na@example.com", "@example.com"],
  },
  {
    name: "IPv4", validator: ipv4Validator,
    valid: ["0.0.0.0", "192.168.1.1", " 255.255.255.255 "],
    invalid: ["", "256.0.0.1", "1.2.3", "1.2.3.4.5", "01.2.3.4", "a.b.c.d"],
  },
  { name: "máscara", validator: maskValidator, valid: ["1", "24", "32"], invalid: ["0", "33", "", "x"] },
  { name: "obligatorio", validator: requiredValidator, valid: ["a", " "], invalid: [""] },
  {
    name: "contraseña repetida", validator: matchPasswordValidator("clave"),
    valid: ["clave"], invalid: ["Clave", ""],
  },
  {
    name: "puertos", validator: portsValidator,
    valid: ["", "80", "8080:80", "8080:80, 443", "65535"],
    invalid: ["0", "65536", "80:80", "1023:80", "8080:80:1", "abc", "80,", "8080:"],
  },
  {
    name: "ruta", validator: PathValidator,
    valid: ["/data", "/var/lib/my_sql-1.0"],
    invalid: ["", " ", "/", "data", "/host:/container", "/:/data", "datos:/data", "~:/data", "/a\\b", "/a:", "/a:b", "/a/../b", "/a/./b", "/a/..", "/a/.", "/a?", "/a*b"],
  },
  {
    name: "PromQL", validator: prometheusExpressionValidator,
    valid: ["up == 0", "rate(requests_total[5m]) > 100", "sum(up)", 'up{job="a(b"} == 0', "up{job='a'} == 0"],
    invalid: [
      "", "up", 'up{job="a"}', "up[5m]", "rate(up[5m) > 1", "(up == 0", "up == 0)", 'up{job="a} == 0',
      "rate() > 1", "rate(up[5x]) > 1", "up == 0; drop", "up{} == 0",
    ],
  },
];

describe.each(cases)("validador de $name", ({ validator, valid, invalid }) => {
  test.each(valid)("acepta %j", (value) => expect(validator.isValid(value)).toBe(true));
  test.each(invalid)("rechaza %j", (value) => expect(validator.isValid(value)).toBe(false));
  it("explica el problema", () => expect(validator.message).not.toBe(""));
});

test("los valores que no son texto no son puertos ni rutas", () => {
  expect(isValidPortList(8080)).toBe(false);
  expect(PathValidator.isValid(undefined as unknown as string)).toBe(false);
});

describe("configuración de la aplicación", () => {
  const service = (values: Partial<ServiceDto> = {}): ServiceDto => ({ name: "api", image: "node", ...values });
  const alert: AlertCreateDto = {
    alert: "Caida", expr: "up == 0", for_time: "1m", severity: "critical", summary: "s",
    description: "", firing_action: "", resolved_action: "", overrides_global_alert: "",
  };
  const validate = (values: Partial<CreateAppDto> = {}, alerts: AlertCreateDto[] = []) =>
    validateAppConfiguration({
      name: "demo", services: [service()], current_scale: 1, min_scale: 1, max_scale: 1,
      user_id: 1, is_template: false, ...values,
    }, alerts);

  it("acepta una aplicación completa sin avisos", () => {
    const complete = service({
      ports: ["8080:80"], environment: { DB_HOST: "db" }, volumes: ["/data", { path: "/a/b" }],
      networks: ["red", { name: "otra" }], startup_scripts: [{ name: "a.js", content: "", type: "js" }],
    });
    expect(validate({ services: [complete], environment: { MODO: "x" } }, [alert]))
      .toEqual({ valid: true, warnings: [] });
  });

  it("avisa cuando faltan scripts o redes", () => {
    expect(validate()).toEqual({
      valid: true,
      warnings: ["api: no tiene scripts de arranque.", "api: no tiene redes asociadas."],
    });
  });

  const ok = service();
  test.each<[string, Partial<CreateAppDto>, object]>([
    ["sin nombre", { name: "" }, { field: "app-name" }],
    ["sin servicios", { services: undefined }, { title: "Validación requerida" }],
    ["servicio sin nombre", { services: [ok, service({ name: " " })] }, { field: "service-name", serviceIndex: 1 }],
    ["servicio sin imagen", { services: [ok, service({ image: "" })] }, { field: "service-image", serviceIndex: 1 }],
    ["variable sin clave", { environment: { " ": "x" } }, { field: "app-environment-0-key" }],
    ["variable sin valor", { environment: { A: "1", B: " " } }, { field: "app-environment-1-value" }],
    [
      "clave inválida", { services: [service({ environment: { "db-host": "x" } })] },
      { field: "service-environment-0-key", serviceIndex: 0, environmentIndex: 0 },
    ],
    ["puerto inválido", { services: [service({ ports: ["80:80"] })] }, { field: "service-ports", serviceIndex: 0 }],
    ["recursos inválidos", { services: [service({ resources: { max: { cpus: "1" } } })] }, { field: "service-resources", serviceIndex: 0 }],
    ["una carpeta de la computadora", { services: [service({ volumes: ["/home:/data"] })] }, { field: "service-volume" }],
    ["volumen inválido", { services: [service({ volumes: ["data"] })] }, { field: "service-volume" }],
    ["red sin nombre", { services: [service({ networks: [{ name: " " }] })] }, { field: "network-name" }],
  ])("rechaza una aplicación con %s", (_name, values, issue) => {
    expect(validate(values)).toEqual({ valid: false, issue: expect.objectContaining(issue) });
  });

  test.each(["alert", "expr", "for_time", "summary"] as const)("rechaza una alerta sin %s", (field) => {
    expect(validate({}, [{ ...alert, [field]: " " }]))
      .toMatchObject({ valid: false, issue: { title: "Validación de alertas" } });
  });
});
