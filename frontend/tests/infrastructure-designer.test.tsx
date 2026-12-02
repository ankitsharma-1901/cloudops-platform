import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import InfrastructureDesigner from "../components/infrastructure-designer";
import { maxNodes, parseBlueprint, sampleBlueprint } from "../lib/infrastructure-blueprint";

const storageKey = "cloudops.designer.test";

function canvas() {
  return within(screen.getByRole("region", { name: "Architecture canvas" }));
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("Infrastructure Designer", () => {
  beforeEach(() => localStorage.clear());

  it("edits topology and properties and reloads a saved draft after remount", () => {
    const view = render(<InfrastructureDesigner storageKey={storageKey} />);
    expect(canvas().getAllByRole("button")).toHaveLength(5);
    fireEvent.click(canvas().getByRole("button", { name: /Web server A/ }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Frontend" } });
    fireEvent.change(screen.getByLabelText("Workload"), { target: { value: "API" } });
    fireEvent.change(screen.getByLabelText("Node type"), { target: { value: "database" } });
    click("Add node");
    expect(screen.getByLabelText("Upstream node")).toHaveValue("compute-1");
    fireEvent.change(screen.getByLabelText("Upstream node"), { target: { value: "compute-2" } });
    fireEvent.click(canvas().getByRole("button", { name: /Web server B/ }));
    click("Remove node");
    expect(canvas().getAllByRole("button")).toHaveLength(5);
    fireEvent.click(canvas().getByRole("button", { name: /Database 2/ }));
    expect(screen.getByLabelText("Upstream node")).toHaveValue("");
    click("Save blueprint");
    expect(screen.getByRole("status")).toHaveTextContent("Blueprint saved");
    view.unmount();
    render(<InfrastructureDesigner storageKey={storageKey} />);
    click("Load blueprint");
    fireEvent.click(canvas().getByRole("button", { name: "Frontend, Compute" }));
    expect(screen.getByLabelText("Workload")).toHaveValue("API");
    expect(canvas().queryByRole("button", { name: /Web server B/ })).toBeNull();
  });

  it("preserves the current draft when the stored JSON is invalid", () => {
    localStorage.setItem(storageKey, "{");
    render(<InfrastructureDesigner storageKey={storageKey} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Draft network" } });
    click("Load blueprint");
    expect(screen.getByRole("status")).toHaveTextContent("Could not load");
    expect(screen.getByLabelText("Name")).toHaveValue("Draft network");
  });

  it("supports an empty draft and refuses to save a blank name", () => {
    localStorage.setItem(storageKey, '{"version":1,"nodes":[]}');
    render(<InfrastructureDesigner storageKey={storageKey} />);
    click("Load blueprint");
    expect(canvas().getByText("Add a node to start your blueprint.")).toBeInTheDocument();
    click("Add node");
    expect(screen.getByLabelText("Upstream node")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "  " } });
    click("Save blueprint");
    expect(screen.getByRole("status")).toHaveTextContent("Give every node a name");
    expect(localStorage.getItem(storageKey)).toBe('{"version":1,"nodes":[]}');
  });
});

describe("blueprint validation", () => {
  it("round-trips the versioned sample", () => {
    expect(parseBlueprint(JSON.stringify(sampleBlueprint))).toEqual(sampleBlueprint);
  });

  const [network, balancer] = sampleBlueprint.nodes;
  const invalidCases: [string, unknown][] = [
    ["unknown version", { ...sampleBlueprint, version: 2 }],
    ["unsupported type", { version: 1, nodes: [{ ...network, type: "serverless" }] }],
    ["duplicate IDs", { version: 1, nodes: [network, network] }],
    ["dangling references", { version: 1, nodes: [balancer] }],
    ["wrong upstream tier", { version: 1, nodes: [network, { ...balancer, upstreamId: balancer.id }] }],
    ["oversized drafts", { version: 1, nodes: Array.from({ length: maxNodes + 1 }, (_, id) => ({ ...network, id: String(id) })) }],
  ];
  it.each(invalidCases)("rejects %s", (_, draft) => {
    expect(() => parseBlueprint(JSON.stringify(draft))).toThrow();
  });
});
