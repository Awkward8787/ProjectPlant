import { Button } from "@astryxdesign/core/Button";
import type { ProcessEdge, ProcessGraphicModel, ProcessNode } from "./types.ts";
import { isAbnormal } from "./view-model.ts";
import { ConfidenceBadge } from "./ConfidenceBadge.tsx";

export function ProcessGraphic({
  model,
  selectedTargetId,
  onPick,
}: {
  model: ProcessGraphicModel;
  selectedTargetId: string | null;
  onPick: (node: ProcessNode) => void;
}) {
  const index = new Map(model.nodes.map((node, position) => [node.id, position]));
  const between = new Map<number, ProcessEdge[]>();
  const branches = new Map<number, ProcessEdge[]>();

  for (const edge of model.edges) {
    const from = index.get(edge.from.id);
    const to = index.get(edge.to.id);
    if (from === undefined || to === undefined || from === to) continue;
    if (Math.abs(from - to) === 1) {
      const earlier = Math.min(from, to);
      const list = between.get(earlier) ?? [];
      list.push(edge);
      between.set(earlier, list);
    } else {
      const list = branches.get(from) ?? [];
      list.push(edge);
      branches.set(from, list);
    }
  }

  return (
    <div className="schematic">
      {model.nodes.map((node, position) => (
        <div key={node.id} className="schematic-unit">
          <NodeButton node={node} selectedTargetId={selectedTargetId} onPick={onPick} />
          {(branches.get(position) ?? []).map((edge) => (
            <Line key={edge.id} edge={edge} branch destination={edge.to.label} />
          ))}
          {(between.get(position) ?? []).map((edge) => (
            <Line key={edge.id} edge={edge} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Line({
  edge,
  branch = false,
  destination,
}: {
  edge: ProcessEdge;
  branch?: boolean;
  destination?: string;
}) {
  const marked = isAbnormal(edge.confidence);
  return (
    <div className={marked ? "schematic-line is-abnormal" : "schematic-line"} data-branch={branch ? "true" : "false"}>
      <span className="pid-line-id">{edge.id}</span>
      <span>{edge.lineTag}</span>
      <span>{edge.material}</span>
      {destination ? <span>{destination}</span> : null}
      <ConfidenceBadge confidence={edge.confidence} />
    </div>
  );
}

function NodeButton({
  node,
  selectedTargetId,
  onPick,
}: {
  node: ProcessNode;
  selectedTargetId: string | null;
  onPick: (node: ProcessNode) => void;
}) {
  const marked = isAbnormal(node.confidence);
  return (
    <div className="pid-node">
      <Button
        type="button"
        variant="secondary"
        size="lg"
        label={node.label}
        className={marked ? "abnormal" : undefined}
        aria-pressed={node.targetId !== null && node.targetId === selectedTargetId}
        onClick={() => onPick(node)}
      />
      <ConfidenceBadge confidence={node.confidence} />
    </div>
  );
}
