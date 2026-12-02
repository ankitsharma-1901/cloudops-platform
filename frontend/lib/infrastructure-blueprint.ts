export const nodeTypes = ["network", "load-balancer", "compute", "database"] as const;
export type NodeType = (typeof nodeTypes)[number];

export const nodeSettings = {
  network: { label: "Network", property: "Address range", initial: "10.0.0.0/16" },
  "load-balancer": { label: "Load balancer", property: "Listener", initial: "HTTPS :443" },
  compute: { label: "Compute", property: "Workload", initial: "Web application" },
  database: { label: "Database", property: "Engine", initial: "PostgreSQL" },
} satisfies Record<NodeType, { label: string; property: string; initial: string }>;

export type BlueprintNode = {
  id: string;
  type: NodeType;
  name: string;
  configuration: string;
  upstreamId: string | null;
};

export type Blueprint = { version: 1; nodes: BlueprintNode[] };
export const maxNodes = 24;
export const maxNameLength = 60;
export const maxConfigurationLength = 100;

export function upstreamType(type: NodeType) {
  return nodeTypes[nodeTypes.indexOf(type) - 1] as NodeType | undefined;
}

export function makeNode(id: string, type: NodeType, name: string, upstreamId: string | null): BlueprintNode {
  return { id, type, name, configuration: nodeSettings[type].initial, upstreamId };
}

export const sampleBlueprint: Blueprint = {
  version: 1,
  nodes: [
    makeNode("network-1", "network", "Application VPC", null),
    makeNode("load-balancer-1", "load-balancer", "Public entry point", "network-1"),
    makeNode("compute-1", "compute", "Web server A", "load-balancer-1"),
    makeNode("compute-2", "compute", "Web server B", "load-balancer-1"),
    makeNode("database-1", "database", "Application database", "compute-1"),
  ],
};

export function removeNode(blueprint: Blueprint, id: string): Blueprint {
  return {
    ...blueprint,
    nodes: blueprint.nodes.filter((node) => node.id !== id).map((node) =>
      node.upstreamId === id ? { ...node, upstreamId: null } : node),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNodeType(value: unknown): value is NodeType {
  return nodeTypes.some((type) => type === value);
}

export function parseBlueprint(json: string): Blueprint {
  const data: unknown = JSON.parse(json);
  if (!isRecord(data) || data.version !== 1 || !Array.isArray(data.nodes) || data.nodes.length > maxNodes) {
    throw new Error("Invalid blueprint version or node count.");
  }

  const nodes: BlueprintNode[] = [];
  const byId = new Map<string, BlueprintNode>();
  for (const value of data.nodes as unknown[]) {
    if (!isRecord(value)) throw new Error("Invalid blueprint node.");
    const { id, type, name, configuration, upstreamId } = value;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,64}$/.test(id) || byId.has(id) ||
        !isNodeType(type) || typeof name !== "string" || !name.trim() || name.length > maxNameLength ||
        typeof configuration !== "string" || configuration.length > maxConfigurationLength ||
        (upstreamId !== null && typeof upstreamId !== "string")) {
      throw new Error("Invalid blueprint node.");
    }
    const node = { id, type, name, configuration, upstreamId };
    nodes.push(node);
    byId.set(id, node);
  }

  for (const node of nodes) {
    if (node.upstreamId === null) continue;
    const upstream = byId.get(node.upstreamId);
    if (!upstream || upstream.type !== upstreamType(node.type)) {
      throw new Error("Invalid blueprint connection.");
    }
  }

  return { version: 1, nodes };
}
