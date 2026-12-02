"use client";

import { useState } from "react";
import {
  type BlueprintNode, type NodeType, makeNode, maxConfigurationLength, maxNameLength,
  maxNodes, nodeSettings, nodeTypes, parseBlueprint, removeNode, sampleBlueprint, upstreamType,
} from "../lib/infrastructure-blueprint";

const cardWidth = 164;
const cardHeight = 86;
const columnSpacing = 188;
const rowSpacing = 132;
const padding = 24;
const buttonStyle = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50";
const fieldStyle = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export default function InfrastructureDesigner({ storageKey }: { storageKey: string }) {
  const [blueprint, setBlueprint] = useState(sampleBlueprint);
  const [selectedId, setSelectedId] = useState<string | null>(sampleBlueprint.nodes[0].id);
  const [newType, setNewType] = useState<NodeType>("compute");
  const [feedback, setFeedback] = useState("");
  const selected = blueprint.nodes.find((node) => node.id === selectedId);
  const tiers = nodeTypes.map((type) => blueprint.nodes.filter((node) => node.type === type));
  const width = Math.max(2, ...tiers.map((tier) => tier.length)) * columnSpacing + padding;
  const positions = new Map(tiers.flatMap((tier, row) => tier.map((node, column) => [
    node.id, {
      x: (width - (tier.length - 1) * columnSpacing) / 2 + column * columnSpacing,
      y: padding + row * rowSpacing,
    },
  ] as const)));

  function editNode(id: string, changes: Partial<Pick<BlueprintNode, "name" | "configuration" | "upstreamId">>) {
    setBlueprint((current) => ({
      ...current, nodes: current.nodes.map((node) => node.id === id ? { ...node, ...changes } : node),
    }));
    setFeedback("");
  }

  function addNode() {
    if (blueprint.nodes.length >= maxNodes) return;
    let number = 1;
    while (blueprint.nodes.some((node) => node.id === `${newType}-${number}`)) number++;
    const upstream = selected?.type === upstreamType(newType)
      ? selected
      : blueprint.nodes.find((node) => node.type === upstreamType(newType));
    const node = makeNode(`${newType}-${number}`, newType, `${nodeSettings[newType].label} ${number}`, upstream?.id ?? null);
    setBlueprint({ ...blueprint, nodes: [...blueprint.nodes, node] });
    setSelectedId(node.id);
    setFeedback("");
  }

  function save() {
    const json = JSON.stringify(blueprint);
    try {
      parseBlueprint(json);
    } catch {
      setFeedback("Give every node a name before saving.");
      return;
    }
    try {
      localStorage.setItem(storageKey, json);
      setFeedback("Blueprint saved in this browser.");
    } catch {
      setFeedback("Browser storage is unavailable. Your current blueprint is still open.");
    }
  }

  function load() {
    try {
      const json = localStorage.getItem(storageKey);
      if (json === null) {
        setFeedback("There is no saved blueprint in this browser.");
        return;
      }
      const loaded = parseBlueprint(json);
      setBlueprint(loaded);
      setSelectedId(loaded.nodes[0]?.id ?? null);
      setFeedback("Saved blueprint loaded.");
    } catch {
      setFeedback("Could not load the saved blueprint. Your current blueprint is still open.");
    }
  }

  return <section className="mt-5 space-y-4">
    <p className="text-sm text-slate-600">Map your infrastructure and edit the settings for each resource. Save a draft in this browser.</p>
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-sm font-medium">Node type
        <select className={fieldStyle} value={newType} onChange={(event) => setNewType(event.target.value as NodeType)}>
          {nodeTypes.map((type) => <option key={type} value={type}>{nodeSettings[type].label}</option>)}
        </select>
      </label>
      <button className={buttonStyle} onClick={addNode} disabled={blueprint.nodes.length >= maxNodes}>Add node</button>
      <button className={buttonStyle} onClick={save}>Save blueprint</button>
      <button className={buttonStyle} onClick={load}>Load blueprint</button>
    </div>
    {blueprint.nodes.length >= maxNodes && <p className="text-sm">Blueprints support up to {maxNodes} nodes.</p>}
    <p role="status" className="min-h-5 text-sm text-slate-700">{feedback}</p>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_260px]">
      <div role="region" aria-label="Architecture canvas" tabIndex={0}
        className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50">
        {blueprint.nodes.length === 0 && <p className="p-6 text-sm text-slate-600">Add a node to start your blueprint.</p>}
        {blueprint.nodes.length > 0 && <div className="relative mx-auto"
          style={{ width, height: padding * 2 + rowSpacing * (nodeTypes.length - 1) + cardHeight }}>
          <svg aria-hidden="true" width={width} height="100%" className="pointer-events-none absolute inset-0 text-slate-400">
            {blueprint.nodes.map((node) => {
              const from = node.upstreamId ? positions.get(node.upstreamId) : undefined;
              const to = positions.get(node.id);
              if (!from || !to) return null;
              const midpoint = to.y - (rowSpacing - cardHeight) / 2;
              return <path key={node.id} d={`M ${from.x} ${from.y + cardHeight} C ${from.x} ${midpoint}, ${to.x} ${midpoint}, ${to.x} ${to.y}`}
                fill="none" stroke={selectedId === node.id || selectedId === node.upstreamId ? "#0f766e" : "currentColor"} strokeWidth="2" />;
            })}
          </svg>
          {tiers.flat().map((node) => {
            const position = positions.get(node.id)!;
            const label = node.name.trim() || "Unnamed node";
            return <button key={node.id} type="button" aria-pressed={node.id === selectedId}
              aria-label={`${label}, ${nodeSettings[node.type].label}`}
              title={node.name} onClick={() => { setSelectedId(node.id); setFeedback(""); }}
              style={{ left: position.x - cardWidth / 2, top: position.y, width: cardWidth, height: cardHeight }}
              className={`absolute rounded-lg border bg-white px-3 text-left shadow-sm focus-visible:outline-2 focus-visible:outline-teal-700 ${node.id === selectedId ? "border-teal-700 ring-2 ring-teal-700" : "border-slate-300 hover:border-teal-700"}`}>
              <span className="block text-xs font-medium text-teal-800">{nodeSettings[node.type].label}</span>
              <span className="mt-1 block truncate text-sm font-semibold">{label}</span>
              <span className="mt-1 block truncate text-xs text-slate-600">{node.configuration}</span>
            </button>;
          })}
        </div>}
      </div>
      <aside aria-label="Node properties" className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Node properties</h2>
        {selected ? <>
          <label className="block text-sm font-medium">Name
            <input className={fieldStyle} value={selected.name} maxLength={maxNameLength} required
              onChange={(event) => editNode(selected.id, { name: event.target.value })} />
          </label>
          <label className="block text-sm font-medium">{nodeSettings[selected.type].property}
            <input className={fieldStyle} value={selected.configuration} maxLength={maxConfigurationLength}
              onChange={(event) => editNode(selected.id, { configuration: event.target.value })} />
          </label>
          {upstreamType(selected.type) && <label className="block text-sm font-medium">Upstream node
            <select className={fieldStyle} value={selected.upstreamId ?? ""}
              onChange={(event) => editNode(selected.id, { upstreamId: event.target.value || null })}>
              <option value="">None</option>
              {blueprint.nodes.filter((node) => node.type === upstreamType(selected.type)).map((node) =>
                <option value={node.id} key={node.id}>{node.name.trim() || "Unnamed node"}</option>)}
            </select>
          </label>}
          <button className={`${buttonStyle} text-red-800`} onClick={() => {
            setBlueprint(removeNode(blueprint, selected.id));
            setSelectedId(null);
            setFeedback("Node removed. Connected downstream nodes were kept.");
          }}>Remove node</button>
        </> : <p className="text-sm text-slate-600">Select a node on the canvas to edit it.</p>}
      </aside>
    </div>
  </section>;
}
