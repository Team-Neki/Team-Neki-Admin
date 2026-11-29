import Image from "next/image";
import GoogleOutlined from "@ant-design/icons/GoogleOutlined";
import { Alert, Button, ConfigProvider, Flex } from "antd";
import koKR from "antd/locale/ko_KR";
import { ADMIN_LOGIN_PATH } from "../../../shared/api/admin-api-client";
import { useSignOut } from "../model/useSignOut";
import styles from "./LoginScreen.module.css";

const errorMessage = (error?: string) => {
  if (!error) return undefined;
  if (error === "admin_access_denied") return "관리자 승인 대기 중입니다.";
  if (error === "session_expired") return "로그인이 만료되었습니다. 다시 로그인해 주세요.";
  if (error === "unavailable" || error === "configuration") return "로그인 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  return "로그인하지 못했습니다. 다시 시도해 주세요.";
};

export function LoginScreen({ configured, pending, error }: { configured: boolean; pending: boolean; error?: string }) {
  const signOut = useSignOut();
  const message = !configured ? "로그인 설정을 확인해 주세요." : signOut.error ?? errorMessage(error);
  return <ConfigProvider locale={koKR} theme={{ token: { fontFamily: "inherit", borderRadius: 10, controlHeight: 44 } }}>
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="login-heading">
        <Image className={styles.logo} src="/icon.png" width={52} height={52} alt="네키" priority unoptimized />
        <h1 id="login-heading">Neki Admin</h1>
        <p className={styles.label}>관리자 로그인</p>
        {pending
          ? <Flex vertical gap={8}>
            <Button className={styles.google} block onClick={() => window.location.reload()}>다시 확인</Button>
            <Button type="text" block loading={signOut.busy} disabled={signOut.busy} onClick={signOut.run}>로그아웃</Button>
          </Flex>
          : <Button className={styles.google} aria-label="Google로 로그인" block icon={<GoogleOutlined aria-hidden />} href={ADMIN_LOGIN_PATH} disabled={!configured}>Google로 로그인</Button>}
        <div className={styles.feedback} aria-live="polite">
          {message && <Alert type={!configured || error === "admin_access_denied" ? "warning" : "error"} showIcon title={message} />}
        </div>
      </section>
    </main>
  </ConfigProvider>;
}
