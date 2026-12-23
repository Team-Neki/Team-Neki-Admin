import type { HTMLAttributes, KeyboardEvent } from "react";

/**
 * 표의 행 전체를 눌러 여는 Table onRow 속성. 포커스한 행에서 Enter·Space 로도 연다.
 * 행 안의 링크·버튼에서 올라온 키 입력은 무시하므로 그 요소는 클릭만 stopPropagation 하면 된다.
 */
export const clickableRow = (open: () => void): HTMLAttributes<HTMLElement> => ({
  className: "clickable-row",
  tabIndex: 0,
  onClick: open,
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    open();
  },
});
