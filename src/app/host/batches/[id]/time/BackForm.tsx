"use client";

import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/config";
import type { Recipient } from "@/lib/message/compose";
import type { Say } from "@/lib/message/ready";
import { TellForm, useTell } from "../../../message/TellForm";
import { Ready } from "../../../message/words";

/** R2b (part 2) · one change taken back: what parents get, and the button that does both. */
export function BackForm({ nonce, page, batch, say, date, id, people, picked, text, locale }: {
  nonce: string;
  page: string;
  batch: string;
  say: Extract<Say, "on" | "back" | "xoff" | "soff">;
  date: string;
  /** Of the extra class. */
  id?: string;
  people: Recipient[];
  /** A class for chosen students: only their parents hear, and the database knows who they are. */
  picked: boolean;
  text: string;
  locale: Locale;
}) {
  const t = useTranslations("tell");
  const state = useTell();
  return (
    <TellForm state={state} nonce={nonce} page={page} say={say} to={picked ? [] : people} locale={locale} verb={picked ? "offSome" : say === "on" ? "on" : say === "back" ? "save" : "off"} none={picked ? t("offSomeNote") : undefined} testId="back-form" short>
      <input type="hidden" name="batch" value={batch} />
      <input type="hidden" name="date" value={date} />
      {id && <input type="hidden" name="id" value={id} />}
      <Ready text={text} />
    </TellForm>
  );
}
