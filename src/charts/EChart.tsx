/* eslint-disable @typescript-eslint/no-explicit-any */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, MapChart } from 'echarts/charts';
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { loadGeo } from '../data/load';
import type { ChartTheme } from './options';

echarts.use([BarChart, LineChart, MapChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, VisualMapComponent, CanvasRenderer]);

export function readTheme(): ChartTheme {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim() || '#888';
  return {
    ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'), line: v('--line'), surface: v('--surface'), accent: v('--accent'),
    series: ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7'].map(v),
    seq: ['--q0', '--q1', '--q2', '--q3', '--q4'].map(v),
  };
}

/** Re-render charts when the theme changes. */
export function useChartTheme(): ChartTheme {
  const [t, setT] = useState(readTheme);
  useEffect(() => {
    const h = () => setT(readTheme());
    window.addEventListener('themechange', h);
    return () => window.removeEventListener('themechange', h);
  }, []);
  return t;
}

const maps = new Map<string, Promise<void>>();
export function useMap(name: 'ireland-counties' | 'world' | undefined): boolean {
  const [ready, setReady] = useState(!name || echarts.getMap(name) != null);
  useEffect(() => {
    if (!name || ready) return;
    if (!maps.has(name)) maps.set(name, loadGeo(name).then((g) => { echarts.registerMap(name, g as any); }));
    let live = true;
    maps.get(name)!.then(() => live && setReady(true));
    return () => { live = false; };
  }, [name, ready]);
  return ready;
}

export interface EChartHandle {
  png: () => string | undefined;
}

interface Props {
  option: any;
  className?: string;
  ariaLabel: string;
  map?: 'ireland-counties' | 'world';
  onClick?: (params: any) => void;
  /** Grow past the CSS height when the content needs it (e.g. many wrapped labels). */
  minHeight?: number;
}

export const EChart = forwardRef<EChartHandle, Props>(function EChart({ option, className = 'chart', ariaLabel, map, onClick, minHeight }, ref) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts>();
  const click = useRef(onClick);
  click.current = onClick;
  const mapReady = useMap(map);

  useImperativeHandle(ref, () => ({
    png: () => chart.current?.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: readTheme().surface }),
  }));

  useEffect(() => {
    if (!el.current) return;
    const c = echarts.init(el.current, undefined, { renderer: 'canvas' });
    chart.current = c;
    c.on('click', (p) => click.current?.(p));
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(el.current);
    return () => { ro.disconnect(); c.dispose(); };
  }, []);

  useEffect(() => {
    if (chart.current && mapReady) chart.current.setOption(option, { notMerge: true });
  }, [option, mapReady]);

  return <div ref={el} className={className} role="img" aria-label={ariaLabel} style={{ cursor: onClick ? 'pointer' : undefined, minHeight }} />;
});
