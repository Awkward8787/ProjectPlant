import { Button } from "@astryxdesign/core/Button";
import type { ProcessGraphicModel, ProcessNode } from "./types.ts";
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
  return (
    <div className="pid">
      {model.edges.map((edge) => (
        <div key={edge.id} className="pid-segment">
          <NodeButton node={edge.from} selectedTargetId={selectedTargetId} onPick={onPick} />
          <div className={isAbnormal(edge.confidence) ? "pid-line is-abnormal" : "pid-line"}>
            <span className="pid-line-id">{edge.id}</span>
            <span>{edge.material}</span>
            <span>{edge.lineTag}</span>
            <ConfidenceBadge confidence={edge.confidence} />
          </div>
          <NodeButton node={edge.to} selectedTargetId={selectedTargetId} onPick={onPick} />
        </div>
      ))}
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
