import React, { useMemo } from "react";
import { signColor } from "../../../core/colors";
import { Network } from "../../../core/network/network";
import { magnitudeBand } from "../../../core/network/network-scales";
import { ModelLayer } from "../../../core/types/s3-data";
import { useKeyboardScrollable } from "../../../core/use-keyboard-scrollable";
import {
  ColumnLayout, LABEL_LINE_HEIGHT, activationRange, layoutNetwork, weightThresholds, weightsFit,
} from "../utils/network-layout";
import "./network-view.scss";

/** The production network diagram's edge widths, thin to thick. */
const EDGE_WIDTHS = [1, 2, 3];

interface NetworkViewProps {
  /** The dataset's layer description, input to output. */
  layers?: readonly ModelLayer[];
  /** The dataset's network, when it publishes its weights. */
  network?: Network;
}

function neuronCount(size: number): string {
  return `${size} ${size === 1 ? "neuron" : "neurons"}`;
}

function describe(layer: ModelLayer): string {
  const range = activationRange(layer);
  return [layer.name, neuronCount(layer.size), ...(range ? [range] : [])].join(", ");
}

/** A plain connection block from one column's neurons to the next's: fully connected, weights not drawn. */
function connectionBlockPath(from: ColumnLayout, to: ColumnLayout): string {
  return `M ${from.right} ${from.top} L ${to.left} ${to.top} `
    + `L ${to.left} ${to.bottom} L ${from.right} ${from.bottom} Z`;
}

/**
 * Draws the layers behind a dataset's activations from its layer description: a column per layer,
 * big layers as grids, groups boxed, the recorded layers marked, and each weight when the dataset
 * publishes weights that fit the description and neither column is a grid. It draws whatever the
 * description says, with nothing particular to any dataset.
 */
export const NetworkView: React.FC<NetworkViewProps> = ({ layers, network }) => {
  const [scrollerRef, scrollerProps] = useKeyboardScrollable<HTMLDivElement>();
  const layout = useMemo(() => (layers?.length ? layoutNetwork(layers) : null), [layers]);
  const weighted = useMemo(() => {
    if (!layers || !network || !weightsFit(layers, network)) return null;
    return { network, thresholds: weightThresholds(network) };
  }, [layers, network]);

  if (!layers || !layout) {
    return (
      <div className="explorer-network-view" data-testid="network-view">
        <p className="explorer-network-empty">This dataset doesn&apos;t describe its network.</p>
      </div>
    );
  }

  const { columns, groups, width, height } = layout;
  const gaps = columns.slice(1).map((to, gap) => {
    const from = columns[gap];
    if (!weighted || from.gridded || to.gridded) {
      return (
        <path
          key={gap} className="network-view-connection-block" data-testid="network-connection-block"
          d={connectionBlockPath(from, to)}
        />
      );
    }
    const { weights } = weighted.network.layers[gap];
    return (
      <g key={gap}>
        {weights.flatMap((row, j) => row.map((weight, i) => (
          <line
            key={`${j}-${i}`} className="network-view-edge" data-testid="network-edge"
            x1={from.neurons[i].x} y1={from.neurons[i].y} x2={to.neurons[j].x} y2={to.neurons[j].y}
            stroke={signColor(weight)} strokeWidth={EDGE_WIDTHS[magnitudeBand(weight, weighted.thresholds[gap])]}
          />
        )))}
      </g>
    );
  });

  return (
    <div className="explorer-network-view" data-testid="network-view">
      <div
        ref={scrollerRef} className="explorer-network-scroller" role="region" aria-label="Network diagram"
        {...scrollerProps}
      >
        <svg
          width={width} height={height} viewBox={`0 0 ${width} ${height}`}
          role="img" aria-label={layers.map(describe).join("; ")}
        >
          {groups.map((group, i) => (
            <g key={i} className="network-view-group">
              <rect x={group.x} y={group.y} width={group.width} height={group.height} rx={6} />
              <text x={group.x + 8} y={group.y - 6}>{group.name}</text>
            </g>
          ))}
          {gaps}
          {/* The outlines go over the connection blocks, which cross the boxes' edges. */}
          {groups.map((group, i) => (
            <rect
              key={i} className="network-view-group-outline" data-testid="network-group-outline"
              x={group.x} y={group.y} width={group.width} height={group.height} rx={6}
            />
          ))}
          {columns.map((column, i) => {
            const range = activationRange(column.layer);
            const recorded = range ? "recorded" : "unrecorded";
            return (
              <g
                key={i} className={`network-view-column ${recorded}`} data-testid={`network-column-${recorded}`}
              >
                {column.neurons.map((neuron, n) => (
                  <circle key={n} data-testid="network-neuron" cx={neuron.x} cy={neuron.y} r={column.radius} />
                ))}
                {range && (
                  <rect
                    className="network-view-marker" data-testid="network-marker"
                    x={column.left - 4} y={column.bottom + 5} width={column.right - column.left + 8} height={3}
                  />
                )}
                <text className="network-view-label" x={column.x} y={column.labelY} textAnchor="middle">
                  <tspan className="network-view-name">{column.layer.name}</tspan>
                  <tspan x={column.x} dy={LABEL_LINE_HEIGHT}>{neuronCount(column.layer.size)}</tspan>
                  {range && <tspan x={column.x} dy={LABEL_LINE_HEIGHT}>{range}</tspan>}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
