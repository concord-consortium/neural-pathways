import { Network } from "../../../core/network/network";
import { BandThresholds, terciles } from "../../../core/network/network-scales";
import { ModelLayer } from "../../../core/types/s3-data";

/** A layer of more neurons than this is drawn as a grid of small dots rather than a column of circles. */
export const GRID_THRESHOLD = 30;

const CIRCLE_RADIUS = 6;
const CIRCLE_PITCH = 16;
const DOT_RADIUS = 2;
const DOT_PITCH = 6;
/** Wide enough for the longest label, "activations 768–773", at the view's 12 px. */
const COLUMN_MIN_WIDTH = 140;
/** Leaves room between two group boxes, each padding its columns by GROUP_PADDING. */
const COLUMN_GAP = 60;
const GROUP_PADDING = 12;
const GROUP_LABEL_HEIGHT = 20;
const MARGIN = 8;
/** From the bottom of the group boxes to the first label line's baseline. */
const LABEL_GAP = 20;
export const LABEL_LINE_HEIGHT = 16;
const LABEL_LINES = 3;

export interface Point { x: number; y: number }

export interface ColumnLayout {
  layer: ModelLayer;
  gridded: boolean;
  /** The column's center x, and the extent of its drawn neurons. */
  x: number; left: number; right: number; top: number; bottom: number;
  /** The circle radius, or the dot radius when gridded. */
  radius: number;
  /** One per neuron, in order. */
  neurons: Point[];
  /** The baseline of the first label line. */
  labelY: number;
}

export interface GroupBox { name: string; x: number; y: number; width: number; height: number }

export interface NetworkLayout { columns: ColumnLayout[]; groups: GroupBox[]; width: number; height: number }

interface Slot { layer: ModelLayer; gridded: boolean; perRow: number; drawWidth: number; drawHeight: number }

function slotFor(layer: ModelLayer): Slot {
  const gridded = layer.size > GRID_THRESHOLD;
  if (!gridded) {
    return { layer, gridded, perRow: 1, drawWidth: CIRCLE_PITCH, drawHeight: layer.size * CIRCLE_PITCH };
  }
  const perRow = Math.ceil(Math.sqrt(layer.size));
  const rows = Math.ceil(layer.size / perRow);
  return { layer, gridded, perRow, drawWidth: perRow * DOT_PITCH, drawHeight: rows * DOT_PITCH };
}

/**
 * Lays the layers out left to right, one column each, centered on one line, at full size: one unit
 * is one CSS pixel, whatever the container, so the drawing scrolls rather than shrinks.
 */
export function layoutNetwork(layers: readonly ModelLayer[]): NetworkLayout {
  const slots = layers.map(slotFor);
  const tallest = Math.max(0, ...slots.map(slot => slot.drawHeight));
  const top = MARGIN + GROUP_LABEL_HEIGHT + GROUP_PADDING;
  const centerY = top + tallest / 2;
  const labelY = top + tallest + GROUP_PADDING + LABEL_GAP;

  let cursor = MARGIN + GROUP_PADDING;
  const slotEdges: { left: number; right: number }[] = [];
  const columns = slots.map(slot => {
    const slotWidth = Math.max(slot.drawWidth, COLUMN_MIN_WIDTH);
    slotEdges.push({ left: cursor, right: cursor + slotWidth });
    const x = cursor + slotWidth / 2;
    cursor += slotWidth + COLUMN_GAP;
    const left = x - slot.drawWidth / 2;
    const columnTop = centerY - slot.drawHeight / 2;
    const pitch = slot.gridded ? DOT_PITCH : CIRCLE_PITCH;
    const neurons = Array.from({ length: slot.layer.size }, (_, i) => ({
      x: left + pitch / 2 + (i % slot.perRow) * pitch,
      y: columnTop + pitch / 2 + Math.floor(i / slot.perRow) * pitch,
    }));
    return {
      layer: slot.layer,
      gridded: slot.gridded,
      x, left, right: left + slot.drawWidth, top: columnTop, bottom: columnTop + slot.drawHeight,
      radius: slot.gridded ? DOT_RADIUS : CIRCLE_RADIUS,
      neurons,
      labelY,
    };
  });

  // Runs of neighboring layers with the same group, each boxed on its own.
  const groups: GroupBox[] = [];
  for (let i = 0; i < layers.length;) {
    const name = layers[i].group;
    let end = i;
    while (end + 1 < layers.length && name !== undefined && layers[end + 1].group === name) end++;
    if (name !== undefined) {
      const x = slotEdges[i].left - GROUP_PADDING;
      groups.push({
        name, x, y: top - GROUP_PADDING,
        width: slotEdges[end].right + GROUP_PADDING - x, height: tallest + 2 * GROUP_PADDING,
      });
    }
    i = end + 1;
  }

  const width = (slotEdges.length ? slotEdges[slotEdges.length - 1].right : 0) + GROUP_PADDING + MARGIN;
  const height = labelY + (LABEL_LINES - 1) * LABEL_LINE_HEIGHT + MARGIN;
  return { columns, groups, width, height };
}

/** "activations 768–773", "activation 5", or null for a layer whose values aren't recorded. */
export function activationRange(layer: ModelLayer): string | null {
  const offset = layer.activation_offset;
  if (offset === undefined) return null;
  return layer.size === 1 ? `activation ${offset}` : `activations ${offset}–${offset + layer.size - 1}`;
}

/**
 * Whether the network is the description's shape: its vocabulary, then each weight layer's row count,
 * with every row as long as the layer before it. Only then can its weights be drawn between the
 * described columns; a stale or hand-edited index otherwise gets plain bands rather than misplaced
 * or missing edge ends.
 */
export function weightsFit(layers: readonly ModelLayer[], network: Network): boolean {
  const sizes = [network.vocabulary.length, ...network.layers.map(layer => layer.weights.length)];
  return layers.length === sizes.length
    && layers.every((layer, i) => layer.size === sizes[i])
    && network.layers.every((layer, k) => layer.weights.every(row => row.length === sizes[k]));
}

/**
 * One pair of cut points per gap, from that gap's own |weights|. The production scales band
 * activation × weight over forward passes; this view is about shape, not any one message, so it
 * bands the weights alone.
 */
export function weightBands(network: Network): BandThresholds[] {
  return network.layers.map(layer => terciles(layer.weights.flatMap(row => row.map(Math.abs))));
}
