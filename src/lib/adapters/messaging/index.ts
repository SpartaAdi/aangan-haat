/**
 * MessagingAdapter — V1 bridges to the user's own WhatsApp (click-to-chat). No Business API in V1.0.
 * CLAUDE.md rule 3: every message offers Copy + Share to WhatsApp.
 */
import { waLink } from "@/lib/rules/links";

export interface MessagingAdapter {
  /** Link that opens WhatsApp with `text` ready. No phone → user picks the chat. */
  whatsappLink(text: string, phone?: string | null): string;
}

export const whatsappMessaging: MessagingAdapter = {
  whatsappLink: (text, phone) => waLink(phone, text),
};

export class FakeMessagingAdapter implements MessagingAdapter {
  readonly links: string[] = [];
  whatsappLink(text: string, phone?: string | null) {
    const link = waLink(phone, text);
    this.links.push(link);
    return link;
  }
}
