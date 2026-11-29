import { Button } from "antd";
import { useSignOut } from "../model/useSignOut";
import styles from "./LoginScreen.module.css";
import { useAdminUser } from "./AdminSessionBoundary";

export function LogoutButton() {
  const user = useAdminUser();
  const { run, busy, error } = useSignOut();
  if (!user) return null;
  return <>
    <Button type="text" block className="logout-button" loading={busy} disabled={busy} onClick={run}>로그아웃</Button>
    {error && <p className={styles.logoutError} role="alert">{error}</p>}
  </>;
}
