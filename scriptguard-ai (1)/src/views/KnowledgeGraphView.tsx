import { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Search } from 'lucide-react';
import type { EpisodeRecord, SceneRecord } from '../shared/types';

type NodeKind = 'character' | 'episode' | 'object' | 'location';

interface GraphNode {
  id: string;
  label: string;
  kind: NodeKind;
  x: number;
  y: number;
  meta: string;
  sceneIds: string[];
}

interface GraphEdge {
  id: string;
  from: string;
  to: string;
  relation: string;
}

const NODE_COLORS: Record<NodeKind, string> = {
  character: '#3B82F6',
  episode: '#7C3AED',
  object: '#F59E0B',
  location: '#10B981',
};

interface KnowledgeGraphViewProps {
  episodes: EpisodeRecord[];
  scenes: SceneRecord[];
  onJumpToScene: (sceneId: string) => void;
}

export function KnowledgeGraphView({
  episodes,
  scenes,
  onJumpToScene,
}: KnowledgeGraphViewProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const [enabledKinds, setEnabledKinds] = useState<Record<NodeKind, boolean>>({
    character: true,
    episode: true,
    object: true,
    location: true,
  });
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const edgeSet = new Map<string, GraphEdge>();

    const charList = Array.from(new Set(scenes.flatMap((s) => s.characters))).slice(0, 10);
    const rawObjs = Array.from(new Set(scenes.flatMap((s) => s.objects)));
    const objList = rawObjs
      .filter((o) => !(o === 'Keycard' && rawObjs.includes('Red Keycard')))
      .slice(0, 8);
    const locList = Array.from(new Set(scenes.map((s) => s.location))).slice(0, 8);

    const cx = 560;
    const cy = 320;

    // Episodes in inner ring
    episodes.forEach((ep, idx) => {
      const angle = (idx / Math.max(1, episodes.length)) * Math.PI * 2 - Math.PI / 2;
      const id = `ep-${ep.episodeNumber}`;
      nodeMap.set(id, {
        id,
        label: `Ep ${ep.episodeNumber}`,
        kind: 'episode',
        x: cx + Math.cos(angle) * 95,
        y: cy + Math.sin(angle) * 85,
        meta: ep.title,
        sceneIds: ep.sceneIds,
      });
    });

    // Characters mid ring
    charList.forEach((name, idx) => {
      const angle = (idx / Math.max(1, charList.length)) * Math.PI * 2 - Math.PI / 2;
      const id = `ch-${name}`;
      const matched = scenes.filter((s) => s.characters.includes(name)).map((s) => s.id);
      nodeMap.set(id, {
        id,
        label: name,
        kind: 'character',
        x: cx + Math.cos(angle) * 215,
        y: cy + Math.sin(angle) * 165,
        meta: `${matched.length} scene${matched.length === 1 ? '' : 's'}`,
        sceneIds: matched,
      });
    });

    // Locations left/right outer elliptical arc (cleanly separated from objects)
    locList.forEach((loc, idx) => {
      const angle = (idx / Math.max(1, locList.length)) * Math.PI * 2 + 0.12;
      const id = `loc-${loc}`;
      const matched = scenes.filter((s) => s.location === loc).map((s) => s.id);
      nodeMap.set(id, {
        id,
        label: loc,
        kind: 'location',
        x: cx + Math.cos(angle) * 440,
        y: cy + Math.sin(angle) * 265,
        meta: `${matched.length} scene${matched.length === 1 ? '' : 's'}`,
        sceneIds: matched,
      });
    });

    // Objects mid-outer ring offset by half-step
    objList.forEach((obj, idx) => {
      const angle = ((idx + 0.5) / Math.max(1, objList.length)) * Math.PI * 2 + 0.48;
      const id = `obj-${obj}`;
      const matched = scenes.filter((s) => s.objects.includes(obj)).map((s) => s.id);
      nodeMap.set(id, {
        id,
        label: obj,
        kind: 'object',
        x: cx + Math.cos(angle) * 320,
        y: cy + Math.sin(angle) * 225,
        meta: `${matched.length} mention${matched.length === 1 ? '' : 's'}`,
        sceneIds: matched,
      });
    });

    // Build semantic edges
    for (const sc of scenes) {
      const epId = `ep-${sc.episodeNumber}`;
      for (const ch of sc.characters) {
        const chId = `ch-${ch}`;
        if (!nodeMap.has(chId) || !nodeMap.has(epId)) continue;
        edgeSet.set(`${chId}->${epId}`, {
          id: `${chId}->${epId}`,
          from: chId,
          to: epId,
          relation: 'Appears in',
        });

        for (const obj of sc.objects) {
          const objId = `obj-${obj}`;
          if (nodeMap.has(objId)) {
            edgeSet.set(`${chId}->${objId}`, {
              id: `${chId}->${objId}`,
              from: chId,
              to: objId,
              relation: 'Interacts with / Owns',
            });
          }
        }
      }

      const locId = `loc-${sc.location}`;
      if (nodeMap.has(locId) && nodeMap.has(epId)) {
        edgeSet.set(`${epId}->${locId}`, {
          id: `${epId}->${locId}`,
          from: epId,
          to: locId,
          relation: 'Located at',
        });
      }
    }

    // Sequential episode links
    const sortedEps = [...episodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
    for (let i = 0; i < sortedEps.length - 1; i++) {
      const a = `ep-${sortedEps[i].episodeNumber}`;
      const b = `ep-${sortedEps[i + 1].episodeNumber}`;
      edgeSet.set(`${a}->${b}`, {
        id: `${a}->${b}`,
        from: a,
        to: b,
        relation: 'Occurs before',
      });
    }

    return { nodes: Array.from(nodeMap.values()), edges: Array.from(edgeSet.values()) };
  }, [episodes, scenes]);

  const visibleNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return nodes.filter((n) => {
      if (!enabledKinds[n.kind]) return false;
      if (q && !n.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [nodes, enabledKinds, query]);

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);
  const visibleEdges = useMemo(
    () => edges.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to)),
    [edges, visibleIds]
  );

  const nodeLookup = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode = selectedId ? nodeLookup.get(selectedId) ?? null : null;

  const connectedEdges = useMemo(
    () =>
      selectedNode
        ? edges.filter((e) => e.from === selectedNode.id || e.to === selectedNode.id)
        : [],
    [edges, selectedNode]
  );

  const toggleKind = (kind: NodeKind) => {
    setEnabledKinds((prev) => ({ ...prev, [kind]: !prev[kind] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Knowledge Graph
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pan, zoom, filter entity layers, and click any node to inspect cross-episode connections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['character', 'episode', 'object', 'location'] as NodeKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => toggleKind(kind)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                enabledKinds[kind]
                  ? 'border-slate-300 dark:border-slate-600 bg-white dark:bg-[#111827] text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-transparent text-slate-400'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: enabledKinds[kind] ? NODE_COLORS[kind] : '#64748B' }}
              />
              {kind}s
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter graph nodes..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-0.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out graph"
            className="p-2 text-slate-500 hover:text-blue-500"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="px-1.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in graph"
            className="p-2 text-slate-500 hover:text-blue-500"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            aria-label="Reset graph view"
            className="p-2 text-slate-500 hover:text-blue-500"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive Canvas */}
        <div
          className="lg:col-span-8 h-[520px] overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0A0F1C] cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            if ((e.target as Element).tagName === 'svg' || (e.target as Element).tagName === 'rect') {
              setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            }
          }}
          onPointerMove={(e) => {
            if (dragging) {
              setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
            }
          }}
          onPointerUp={() => setDragging(null)}
          onPointerLeave={() => setDragging(null)}
        >
          <svg
            data-testid="knowledge-graph-svg"
            viewBox="0 0 1120 640"
            className="h-full w-full select-none"
          >
            <rect width="1120" height="640" fill="transparent" />
            <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
              {visibleEdges.map((edge) => {
                const from = nodeLookup.get(edge.from);
                const to = nodeLookup.get(edge.to);
                if (!from || !to) return null;
                const active =
                  selectedNode && (edge.from === selectedNode.id || edge.to === selectedNode.id);
                return (
                  <line
                    key={edge.id}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={active ? '#60A5FA' : 'rgba(148,163,184,0.22)'}
                    strokeWidth={active ? 2 : 1}
                    strokeDasharray={active ? '6 4' : undefined}
                    className={active ? 'animate-dash-flow' : ''}
                  />
                );
              })}

              {visibleNodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                const isConnected =
                  selectedNode &&
                  edges.some(
                    (e) =>
                      (e.from === selectedNode.id && e.to === node.id) ||
                      (e.to === selectedNode.id && e.from === node.id)
                  );
                const dim = selectedNode && !isSelected && !isConnected;

                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedId(node.id)}
                    className="cursor-pointer transition-opacity"
                    style={{ opacity: dim ? 0.3 : 1 }}
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={node.kind === 'episode' ? 20 : isSelected ? 19 : 14}
                      fill={NODE_COLORS[node.kind]}
                      fillOpacity={0.22}
                      stroke={NODE_COLORS[node.kind]}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <circle cx={node.x} cy={node.y} r={4} fill={NODE_COLORS[node.kind]} />
                    <text
                      x={node.x}
                      y={node.y + (node.kind === 'episode' ? 33 : 27)}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight={isSelected ? '600' : '500'}
                      fill="#E2E8F0"
                      stroke="#0A0F1C"
                      strokeWidth="4"
                      paintOrder="stroke"
                    >
                      {node.label.length > 20 ? `${node.label.slice(0, 18)}…` : node.label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Node inspector */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4 overflow-y-auto max-h-[520px]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Node Inspector
          </h2>
          {!selectedNode ? (
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Select any character, episode, object, or location node in the graph to inspect its relationships and jump directly to connected scenes.
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 capitalize">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: NODE_COLORS[selectedNode.kind] }}
                  />
                  {selectedNode.kind} · {selectedNode.meta}
                </div>
                <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                  {selectedNode.label}
                </h3>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-500">
                  Relationships ({connectedEdges.length})
                </h4>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {connectedEdges.map((edge) => {
                    const otherId = edge.from === selectedNode.id ? edge.to : edge.from;
                    const other = nodeLookup.get(otherId);
                    if (!other) return null;
                    return (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => setSelectedId(other.id)}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-left text-xs hover:border-blue-500/50"
                      >
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {other.label}
                        </span>
                        <span className="text-[11px] text-slate-500">{edge.relation}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedNode.sceneIds.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-500">
                    Connected Scenes ({selectedNode.sceneIds.length})
                  </h4>
                  <div className="space-y-1">
                    {selectedNode.sceneIds.slice(0, 8).map((sid) => {
                      const sc = scenes.find((s) => s.id === sid);
                      if (!sc) return null;
                      return (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => onJumpToScene(sid)}
                          className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
                        >
                          Ep {sc.episodeNumber}, {sc.sceneLabel} — {sc.location}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
