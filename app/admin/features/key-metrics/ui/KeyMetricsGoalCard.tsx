import { Card, Typography } from "antd";
import type { KeyMetricsGoal, KeyMetricsRelease } from "../../../types";
import { formatGoalValue, goalDiff, goalSample, MIN_GOAL_SAMPLE, monthDay } from "../model/key-metrics-format";
import { LineChart } from "./KeyMetricsCharts";
import styles from "./KeyMetricsScreen.module.css";

const { Text } = Typography;

export function KeyMetricsGoalCard({ goal, release, color }: { goal: KeyMetricsGoal; release: KeyMetricsRelease; color: string }) {
  const change = goalDiff(goal);
  const small = Math.min(goal.before.den, goal.after.den) < MIN_GOAL_SAMPLE;
  const met = goal.target === null || goal.after.value === null ? null
    : goal.better === "down" ? goal.after.value <= goal.target : goal.after.value >= goal.target;
  return <Card className={`content-card ${styles.goal}`}>
    <h3 className={styles.cardTitle}>{goal.label}</h3>
    <Text type="secondary" className={styles.caption}>{goal.why}</Text>
    <p className={styles.beforeAfter}><span>{formatGoalValue(goal, goal.before.value)}</span> → <strong>{formatGoalValue(goal, goal.after.value)}</strong></p>
    <p className={change ? (change.diff === 0 ? styles.change : change.good ? styles.good : styles.bad) : styles.change}>
      {change ? `${change.text} ${change.diff === 0 ? "그대로예요" : change.good ? "좋아졌어요" : "나빠졌어요"}` : "배포 전 데이터가 없어 비교할 수 없어요"}
    </p>
    <LineChart height={130} label={`${goal.label} 주별 추이`} format={(value) => (goal.format === "time" ? `${value}초` : formatGoalValue(goal, value))}
      rows={goal.weeks.map((week) => ({ period: week.period, partial: week.partial, values: { value: week.value } }))}
      series={[{ key: "value", label: "", color }]}
      markers={[{ period: release.date, label: `${monthDay(release.date)} 배포` }]} />
    <Text type="secondary" className={styles.caption}>{goalSample(goal)}{small ? " · 표본이 작아 참고만" : ""}</Text>
    {met !== null && <p className={met ? styles.good : styles.bad}>목표 {formatGoalValue(goal, goal.target)} {goal.better === "down" ? "이하" : "이상"} · {met ? "달성" : "미달"}</p>}
  </Card>;
}
