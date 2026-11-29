import { useState } from "react";
import { createManualBooth, deleteManualBooth, updateManualBooth, type ManualBooth } from "../api/manual-booth-api";
import { toCreateBody, toDraft, toPatchBody, type ManualBoothDraft } from "./manual-booth";

/** 등록은 POST, 수정은 바뀐 필드만 PATCH. 바뀐 것이 없으면 요청하지 않고 false 를 돌려준다. */
export function useManualBoothMutations() {
  const [saving, setSaving] = useState(false);
  const save = async (initial: ManualBooth | undefined, draft: ManualBoothDraft) => {
    const patch = initial ? toPatchBody(toDraft(initial), draft) : null;
    if (initial && !patch) return false;
    setSaving(true);
    try {
      if (initial && patch) await updateManualBooth(initial.id, patch);
      else await createManualBooth(toCreateBody(draft));
      return true;
    } finally {
      setSaving(false);
    }
  };
  return { saving, save, remove: deleteManualBooth };
}
