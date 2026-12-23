/** 표에서 예/아니오를 O/X 로 보여 준다. 스크린 리더에는 라벨을 읽힌다. */
export function BooleanMark({ value, yesLabel, noLabel }: { value: boolean; yesLabel: string; noLabel: string }) {
  return <span className={`boolean-mark ${value ? "is-yes" : "is-no"}`} aria-label={value ? yesLabel : noLabel}>{value ? "O" : "X"}</span>;
}
