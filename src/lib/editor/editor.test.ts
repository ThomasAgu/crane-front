import { dockerDefaults } from "./DockerDefaults";
import { beforeEach, describe, expect, it, test, vi } from "vitest";
import type { Edge, Node } from "reactflow";
import type { AlertDto } from "@/lib/dto/AlertDto";
import type { AppDto } from "@/lib/dto/AppDto";
import { stubApi } from "@/test/utils";
import { getImageDetails, searchDockerImages } from "./DockerHubService";
import { editorService } from "./EditorService";
import { PathValidator } from "@/lib/validators/PathValidator";
import { reactFlowService, type TemplateType } from "./ReactFlowService";

const node = (id: string, type: string, data: Record<string, unknown> = {}): Node => ({
  id, type, data, position: { x: 0, y: 0 },
});
const edge = (source: string, target: string): Edge => ({ id: `${source}-${target}`, source, target });

describe("editor del laboratorio", () => {
  const app = node("app", "app", { name: "Mi App", maximas: 3 });
  const api = node("api", "service", {
    name: "Mi Api", image: "node", ports: "8080:80, 90", labels: [" a=b "], restartPolicy: "always",
  });
  const db = node("db", "service", { name: "db", ports: ["3306"] });
  const network = node("net", "network", { name: "Red Interna", driver: "bridge" });
  const volume = node("vol", "volume", { containerPath: "/data" });
  const logs = node("logs", "volume", { containerPath: "/logs" });

  beforeEach(() => {
    editorService.clearAlerts();
    editorService.updateState(
      [app, api, db, network, volume, logs],
      [edge("app", "api"), edge("app", "db"), edge("api", "net"), edge("vol", "api"), edge("api", "logs")],
    );
  });

  it("exporta el diagrama como aplicación", () => {
    expect(editorService.exportAppDto()).toEqual({
      name: "miapp",
      hosts: [""],
      current_scale: 1,
      min_scale: 1,
      max_scale: 3,
      environment: {},
      user_id: null,
      is_template: false,
      services: [
        {
          name: "miapi", image: "node", command: null, ports: ["8080:80", "90"], labels: ["a=b"],
          volumes: [{ path: "/data" }, { path: "/logs" }],
          networks: [expect.objectContaining({ name: "redinterna", driver: "bridge" })],
          environment: {}, restart_policy: "always", startup_scripts: [],
        },
        expect.objectContaining({
          name: "db", image: "", ports: ["3306"], volumes: [], networks: [], restart_policy: "unless-stopped",
        }),
      ],
    });
  });

  it("exporta un diagrama vacío", () => {
    editorService.setNodes([]);
    editorService.setEdges([]);
    expect(editorService.exportAppDto()).toMatchObject({ name: "", services: [] });
    expect(editorService.isAppNodeCreated()).toBe(false);
  });

  it("incluye las alertas normalizadas", () => {
    const alert = { id: 1, app_id: 2, alert: "Caida", for_time: 5 } as AlertDto;
    editorService.setAlerts([alert]);
    const [exported] = editorService.exportAppDto().alerts!;
    expect(exported).toMatchObject({ alert: "Caida", for_time: "5", overrides_global_alert: "" });
    expect(exported).not.toHaveProperty("id");
    expect(editorService.getAlerts()).toHaveLength(1);
  });

  it("encuentra nodos y sus conexiones", () => {
    expect(editorService.getAppNode()).toBe(app);
    expect(editorService.getNodeById("db")).toBe(db);
    expect(editorService.getNodeByServiceName("MIAPI")).toBe(api);
    expect(editorService.getServiceNodeByIndex(1)).toBe(db);
    expect(editorService.getNetworkDataBySelectedNode(api)).toEqual([network.data]);
    expect(editorService.getVolumeNamesBySelectedNode(api)).toEqual([volume.data, logs.data]);
    expect(editorService.getServicesConnectedToApp(app)).toEqual([api.data, db.data]);
  });

  it("solo permite las conexiones válidas", () => {
    expect(editorService.isValidEdgeConnection("app", "api")).toBe(true);
    expect(editorService.isValidEdgeConnection("app", "net")).toBe(false);
    expect(editorService.isValidEdgeConnection("net", "api")).toBe(false);
    expect(editorService.isValidEdgeConnection("app", "x")).toBe(false);
    expect(editorService.getAllowedAddTypesForTarget(api)).toEqual(["network", "volume"]);
    expect(editorService.getAllowedAddTypesForTarget(node("x", "otro"))).toEqual([]);
  });

  it("indica el servicio con puertos inválidos", () => {
    expect(editorService.validateServicePorts()).toBeNull();
    editorService.setNodeData("db", { ports: "80:80" });
    expect(editorService.validateServicePorts()).toMatchObject({ serviceIndex: 1 });
  });

  it("genera nombres libres y aplica los valores de la imagen", () => {
    expect(editorService.getNodeNewNamesByType("service")).toBe("Service 1");
    editorService.setNodeData("api", { name: "Service 1", environment: { PROPIA: "1" } });
    expect(editorService.getNodeNewNamesByType("service")).toBe("Service 2");
    editorService.applyImageDefaultsToNode("api", "mysql");
    expect(editorService.getNodeById("api")?.data).toMatchObject({
      image: "mysql", ports: ["3306"], environment: { PROPIA: "1", MYSQL_DATABASE: "mydb" },
    });
    const before = editorService.getNodes();
    editorService.applyImageDefaultsToNode("api", "desconocida");
    expect(editorService.getNodes()).toBe(before);
  });

  it("muestra la configuración como JSON indentado", () => {
    const dto = editorService.exportAppDto();
    const text = editorService.generateMakefileFromApp(dto);
    expect(JSON.parse(text)).toEqual(dto);
    expect(text.split("\n").every((line) => line.startsWith("\t"))).toBe(true);
  });
});

describe("diagrama de una aplicación", () => {
  test.each<TemplateType>(["blank", "custom", "microservices", "database", "simple-api"])(
    "la plantilla %s conecta nodos que existen", (template) => {
      const { nodes, edges } = reactFlowService.getTemplateGraph(template);
      const ids = nodes.map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
      edges.forEach(({ source, target }) => expect(ids).toEqual(expect.arrayContaining([source, target])));
    },
  );

  it("dibuja servicios, volúmenes y redes compartidas una sola vez", () => {
    const { nodes, edges } = reactFlowService.getGraphForApp({
      id: 1, name: "demo", current_scale: 2,
      services: [
        { name: "api", image: "node", ports: ["80", "90"], networks: ["red"], volumes: ["/a", { path: "/:/b" }] },
        { name: "db", image: "mysql", networks: [{ name: "red", address: "10.0.0.1" }] },
      ],
    } as AppDto);
    expect(nodes.map(({ id }) => id)).toEqual([
      "app-1", "service-0", "service-1", "network-red", "volume-0-0", "volume-0-1",
    ]);
    expect(edges.map(({ source, target }) => `${source}>${target}`)).toEqual([
      "app-1>service-0", "app-1>service-1", "service-0>network-red", "service-1>network-red",
      "service-0>volume-0-0", "service-0>volume-0-1",
    ]);
    expect(nodes[1].data).toMatchObject({ name: "api", ports: "80, 90", startupScripts: [] });
    expect(nodes[5].data.containerPath).toBe("/b");
  });
});

describe("búsqueda en Docker Hub", () => {
  it("devuelve los resultados", async () => {
    stubApi({
      "GET /docker-hub/search?query=node": [{ name: "node" }],
      "GET /docker-hub/library/node/details": { name: "node" },
    });
    await expect(searchDockerImages("node")).resolves.toEqual([{ name: "node" }]);
    await expect(getImageDetails("library/node")).resolves.toEqual({ name: "node" });
  });

  it("queda vacía sin texto o ante un error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = stubApi({});
    await expect(searchDockerImages("")).resolves.toEqual([]);
    await expect(getImageDetails("")).resolves.toBeNull();
    expect(calls).toHaveLength(0);
    await expect(searchDockerImages("node")).resolves.toEqual([]);
    await expect(getImageDetails("node")).resolves.toBeNull();
  });
});

describe("valores por defecto de las imágenes", () => {
  it.each(Object.entries(dockerDefaults))("%s sugiere volúmenes que se pueden crear", (_image, { volumes = [] }) => {
    for (const volume of volumes) expect(PathValidator.isValid(volume), volume).toBe(true);
  });
});
