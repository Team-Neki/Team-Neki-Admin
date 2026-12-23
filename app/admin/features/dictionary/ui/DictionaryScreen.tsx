"use client";

import { Tabs } from "antd";
import { AdminPageHeader } from "../../../shared/ui/AdminPageHeader";
import { KeywordTab } from "./KeywordTab";
import { PublicationTab } from "./PublicationTab";

export function DictionaryScreen() {
  return (
    <>
      <AdminPageHeader title="사전 관리" />
      <Tabs items={[
        { key: "keywords", label: "사전", children: <KeywordTab /> },
        { key: "publication", label: "발행", children: <PublicationTab /> },
      ]} />
    </>
  );
}
