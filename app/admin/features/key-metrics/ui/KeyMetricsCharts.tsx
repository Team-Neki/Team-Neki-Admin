import { useEffect, useRef, useState } from "react";
import type { KeyMetricsUnit } from "../../../types";
import { DAY_NAMES, UNIT } from "../model/key-metrics-format";
import styles from "./KeyMetricsScreen.module.css";

export type LineSeries = { key: string; label: string; color: string };
export type LineRow = { period: string; partial: boolean; values: Record<string, number | null> };
export type LineMarker = { period: string; label: string };

const useElementWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
};

const niceMax = (value: number) => {
  if (value <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((candidate) => candidate >= value) ?? value;
};

// 꺾은선. 진행 중인 마지막 기간은 점선, 배포한 날이 든 칸에는 세로 점선
export function LineChart({ rows, series, format, markers = [], height = 200, label, unit = "week" }: {
  rows: LineRow[];
  series: LineSeries[];
  format: (value: number) => string;
  markers?: LineMarker[];
  height?: number;
  label: string;
  unit?: KeyMetricsUnit;
}) {
  const [ref, width] = useElementWidth();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...rows.flatMap((row) => series.map((s) => row.values[s.key] ?? 0))));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => max * ratio);
  const margin = { top: 18, right: series.length > 1 ? 64 : 12, bottom: 22, left: 44 };
  const innerWidth = Math.max(0, width - margin.left - margin.right);
  const x = (index: number) => margin.left + (rows.length > 1 ? (index / (rows.length - 1)) * innerWidth : innerWidth / 2);
  const y = (value: number) => margin.top + (1 - value / max) * (height - margin.top - margin.bottom);
  const path = (key: string, from: number, to: number) => {
    let d = "";
    let pen = false;
    for (let index = from; index <= to; index += 1) {
      const value = rows[index]?.values[key];
      if (value === null || value === undefined) { pen = false; continue; }
      d += `${pen ? "L" : "M"}${x(index)},${y(value)}`;
      pen = true;
    }
    return d;
  };
  const last = rows.length - 1;
  const partial = rows[last]?.partial ?? false;
  const solidEnd = partial ? last - 1 : last;
  // 선 끝 이름표: 겹치지 않게 13px씩 띄운다
  const endLabels = series.length < 2 ? [] : series.flatMap((s) => {
    const end = [...rows.keys()].reverse().find((index) => rows[index].values[s.key] !== null && rows[index].values[s.key] !== undefined);
    return end === undefined ? [] : [{ key: s.key, label: s.label, color: s.color, x: x(end), y: y(rows[end].values[s.key] ?? 0) }];
  }).sort((a, b) => a.y - b.y);
  for (let index = 1; index < endLabels.length; index += 1) {
    if (endLabels[index].y - endLabels[index - 1].y < 13) endLabels[index].y = endLabels[index - 1].y + 13;
  }
  const labelEvery = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor(innerWidth / 52))));

  return <div ref={ref} className={styles.chart} style={{ height }}>
    {width > 0 && rows.length > 0 && <svg width={width} height={height} role="img" aria-label={label}
      onPointerLeave={() => setHover(null)}
      onPointerMove={(event) => {
        const left = event.currentTarget.getBoundingClientRect().left;
        const px = event.clientX - left;
        setHover(Math.max(0, Math.min(last, Math.round(((px - margin.left) / (innerWidth || 1)) * last))));
      }}>
      {ticks.map((tick) => <g key={tick}>
        <line className={styles.gridLine} x1={margin.left} x2={width - margin.right} y1={y(tick)} y2={y(tick)} />
        <text className={styles.tick} x={margin.left - 6} y={y(tick)} dy="0.32em" textAnchor="end">{format(Math.round(tick * 10) / 10)}</text>
      </g>)}
      {rows.map((row, index) => (last - index) % labelEvery === 0 && <text key={row.period} className={styles.tick} x={x(index)} y={height - 6} textAnchor="middle">{UNIT[unit].tick(row.period)}</text>)}
      {markers.map((marker) => {
        const index = rows.findIndex((row) => row.period === UNIT[unit].start(marker.period));
        if (index < 0) return null;
        return <g key={marker.period + marker.label}>
          <line className={styles.marker} x1={x(index)} x2={x(index)} y1={margin.top - 4} y2={height - margin.bottom} />
          <text className={styles.markerLabel} x={x(index) + 4} y={margin.top - 6}>{marker.label}</text>
        </g>;
      })}
      {series.map((s) => <g key={s.key}>
        <path d={path(s.key, 0, solidEnd)} fill="none" stroke={s.color} strokeWidth={2} />
        {partial && <path d={path(s.key, last - 1, last)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray="3 3" />}
        {rows.map((row, index) => row.values[s.key] !== null && row.values[s.key] !== undefined && (rows.length <= 31 || index === last) && <circle key={row.period} cx={x(index)} cy={y(row.values[s.key] ?? 0)} r={2.5}
          fill={row.partial ? "#fff" : s.color} stroke={s.color} />)}
      </g>)}
      {endLabels.map((end) => <text key={end.key} x={end.x + 6} y={end.y} dy="0.32em" fill={end.color} className={styles.seriesLabel}>{end.label}</text>)}
      {hover !== null && <line className={styles.hoverLine} x1={x(hover)} x2={x(hover)} y1={margin.top} y2={height - margin.bottom} />}
    </svg>}
    {hover !== null && rows[hover] && <div className={styles.tooltip} style={{ left: Math.min(x(hover) + 10, Math.max(0, width - 160)) }}>
      <strong>{UNIT[unit].tip(rows[hover].period)}{rows[hover].partial ? " (진행 중)" : ""}</strong>
      {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label} {rows[hover].values[s.key] === null || rows[hover].values[s.key] === undefined ? "—" : format(rows[hover].values[s.key] ?? 0)}</span>)}
    </div>}
  </div>;
}

// 가로 막대 목록
export function BarList({ items, color, label }: { items: Array<{ label: string; value: number; text: string }>; color: string; label: string }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  if (!items.length) return <p className={styles.empty}>아직 데이터가 없어요.</p>;
  return <ul className={styles.barList} aria-label={label}>
    {items.map((item) => <li key={item.label}>
      <span className={styles.barLabel}>{item.label}</span>
      <span className={styles.barTrack}><span style={{ width: `${(item.value / max) * 100}%`, background: color }} /></span>
      <span className={styles.barValue}>{item.text}</span>
    </li>)}
  </ul>;
}

// 요일×시간 색칠표
export function Heatmap({ cells }: { cells: Array<{ dow: number; hour: number; avg: number }> }) {
  const max = Math.max(1, ...cells.map((cell) => cell.avg));
  return <div className={styles.heatmap} role="img" aria-label="요일·시간대별 평균 사용자 수">
    <span />
    {Array.from({ length: 24 }, (_, hour) => <span key={hour} className={styles.heatHour}>{hour % 3 === 0 ? `${hour}시` : ""}</span>)}
    {DAY_NAMES.map((day, dow) => [
      <span key={`d${dow}`} className={styles.heatDay}>{day}</span>,
      ...cells.filter((cell) => cell.dow === dow).map((cell) => <span key={`${dow}-${cell.hour}`} className={styles.heatCell}
        title={`${day} ${cell.hour}시 · 평균 ${cell.avg}명`} style={{ opacity: 0.08 + 0.92 * Math.sqrt(cell.avg / max) }} />),
    ])}
  </div>;
}
