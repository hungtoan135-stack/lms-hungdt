/**
 * Core mathematical visual & CAS types for EDUMATH TBS Unified v4.0
 */

export type ColorKey = 'B' | 'R' | 'G' | 'O' | 'P' | 'X' | 'ink' | string;

export interface PlotFnSpec {
  expr: string;
  color?: ColorKey;
  col?: ColorKey;
  label?: string;
  labelAt?: number;
  dashed?: boolean;
  dash?: boolean;
  domain?: [number, number];
  a?: number | string;
  b?: number | string;
  step?: number;
  stepMax?: number;
  width?: number;
  w?: number;
}

export interface PlotPointSpec {
  x: number | string;
  y: number | string;
  label?: string;
  lab?: string;
  color?: ColorKey;
  col?: ColorKey;
  pos?: 'tr' | 'tl' | 'br' | 'bl' | 't' | 'b' | 'l' | 'r';
  ang?: number;
  hi?: boolean;
  project?: boolean;
  step?: number;
  stepMax?: number;
}

export interface PlotLineSpec {
  x1?: number | string;
  y1?: number | string;
  x2?: number | string;
  y2?: number | string;
  pts?: Array<[number | string, number | string]>;
  color?: ColorKey;
  col?: ColorKey;
  dashed?: boolean;
  dash?: boolean;
  arrow?: boolean;
  width?: number;
  w?: number;
  clip?: boolean;
  label?: string;
  step?: number;
  stepMax?: number;
}

export interface PlotAreaSpec {
  fn1: string;
  fn2?: string;
  from: number;
  to: number;
  color?: ColorKey;
  alpha?: number;
  step?: number;
}

export interface PlotSliderSpec {
  name?: string;
  label?: string;
  lab?: string;
  min: number;
  max: number;
  step?: number;
  st?: number;
  value?: number;
  v0?: number;
  show?: string;
}

export type FigureStepItem = string | { t?: string; title?: string; d?: string };

export interface PlotConfig {
  type?: 'plot';
  title?: string;
  xmin?: number;
  xmax?: number;
  ymin?: number;
  ymax?: number;
  ux?: number;
  uy?: number;
  lx?: string;
  ly?: string;
  oAng?: number;
  grid?: boolean;
  axes?: boolean;
  aspect?: number;
  ticks?: {
    x?: Array<number | [number, string, number?]>;
    y?: Array<number | [number, string, number?]>;
  };
  fns?: PlotFnSpec[];
  points?: PlotPointSpec[];
  pts?: PlotPointSpec[];
  labs?: Array<{ x: number | string; y: number | string; tex?: string; ang?: number; col?: ColorKey; gap?: number; step?: number; stepMax?: number }>;
  lines?: PlotLineSpec[];
  areas?: PlotAreaSpec[];
  bands?: Array<{ a: number | string; b: number | string; col?: ColorKey; op?: number; step?: number; stepMax?: number }>;
  fills?: Array<{ pts: Array<[number | string, number | string]>; col?: ColorKey; op?: number; step?: number; stepMax?: number }>;
  polygons?: Array<{ pts: Array<[number, number]>; color?: ColorKey; alpha?: number; stroke?: boolean; step?: number }>;
  slider?: PlotSliderSpec;
  steps?: FigureStepItem[];
  readout?: string | Array<{ text?: string; step?: number; stepMax?: number }>;
  trace?: boolean | { expr?: string; a?: number; b?: number; x?: string; y?: string };
}

export interface SolidVertexSpec {
  id: string;
  x: number;
  y: number;
  z: number;
  label?: string;
  color?: ColorKey;
}

export interface SolidEdgeSpec {
  from?: string;
  to?: string;
  a?: string;
  b?: string;
  f?: string[];
  color?: ColorKey;
  col?: ColorKey;
  dashed?: boolean;
  dash?: boolean;
  forceSolid?: boolean;
  arrow?: boolean;
  width?: number;
  w?: number;
  step?: number;
  stepMax?: number;
}

export interface SolidFaceSpec {
  verts: string[];
  color?: ColorKey;
  alpha?: number;
  step?: number;
}

export interface SolidConfig {
  type?: 'solid';
  title?: string;
  verts?: SolidVertexSpec[] | Record<string, [number, number, number]>;
  P?: Record<string, [number, number, number]>;
  edges?: Array<SolidEdgeSpec | [string, string]>;
  segs?: SolidEdgeSpec[];
  faces?: Array<SolidFaceSpec | string[]> | Record<string, string[]>;
  fills?: Array<{ pts: string[]; col?: ColorKey; op?: number; step?: number; stepMax?: number }>;
  pts?: Array<{ n: string; col?: ColorKey; hi?: boolean; step?: number }>;
  labs?: Array<{ n: string; t?: string; ang?: number; col?: ColorKey }>;
  oblique?: { x?: [number, number]; y?: [number, number]; z?: [number, number] };
  yaw?: number;
  pitch?: number;
  steps?: FigureStepItem[];
  readout?: string | Array<{ text?: string; step?: number; stepMax?: number }>;
  preset?: string;
}

export interface BBTData {
  xVals: string[];
  yPrimeSigns: string[];
  yVals: string[];
  yLabel?: string;
  yPrimeLabel?: string;
  showYPrime?: boolean;
  title?: string;
}

export interface CASEquivalenceOptions {
  tolerance?: number;
  strictGDPTNumeric?: boolean;
  allowVariablePrefix?: boolean;
}

export interface CASCheckResult {
  isMatch: boolean;
  method: 'exact' | 'cas-symbolic' | 'numeric' | 'ast-numeric' | 'none';
  normalizedUser: string;
  normalizedOfficial: string;
}
