import { brand, shopAddressLine } from "@shared/brand.config";
import { Instagram, Mail, MapPin, MessageCircle, MessageSquare, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { Drawer } from "./Drawer";

export const contactLinks = (text = `Hi ${brand.shortName}! I have a question about a piece.`) => ({
  whatsapp: `https://wa.me/${brand.contact.whatsapp}?text=${encodeURIComponent(text)}`,
  sms: `sms:${brand.contact.phoneE164}?&body=${encodeURIComponent(text)}`,
  tel: `tel:${brand.contact.phoneE164}`,
  mail: `mailto:${brand.contact.email}?subject=${encodeURIComponent(text.slice(0, 80))}`,
  map: `https://maps.google.com/?q=${encodeURIComponent(shopAddressLine())}`,
});

function Row({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className="flex min-h-14 items-center gap-4 rounded-2xl px-4 text-[18px] transition-colors hover:bg-ink/5"
    >
      <span className="text-ink-soft">{icon}</span>
      {children}
    </a>
  );
}

export function ContactButtons({ text }: { text?: string }) {
  const l = contactLinks(text);
  return (
    <div className="-mx-4 flex flex-col">
      <Row href={l.whatsapp} icon={<MessageCircle className="size-6" strokeWidth={1.7} />}>
        WhatsApp
      </Row>
      <Row href={l.sms} icon={<MessageSquare className="size-6" strokeWidth={1.7} />}>
        Text {brand.contact.phoneDisplay}
      </Row>
      <Row href={l.tel} icon={<Phone className="size-6" strokeWidth={1.7} />}>
        Call {brand.contact.phoneDisplay}
      </Row>
      <Row href={l.mail} icon={<Mail className="size-6" strokeWidth={1.7} />}>
        {brand.contact.email}
      </Row>
    </div>
  );
}

export function VisitPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = brand.shop;
  const l = contactLinks();
  return (
    <Drawer open={open} onClose={onClose} label="Visit the shop" title="Come see the rail">
      <a href={l.map} target="_blank" rel="noreferrer" className="group -mx-4 flex min-h-14 items-start gap-4 rounded-2xl px-4 py-3 hover:bg-ink/5">
        <MapPin className="mt-0.5 size-6 shrink-0 text-ink-soft" strokeWidth={1.7} />
        <span className="text-[18px] leading-snug">
          {s.street}
          <br />
          {s.city}, {s.state} {s.zip}
        </span>
      </a>
      <dl className="mt-4 space-y-2">
        {s.hours.map(h => (
          <div key={h.days} className="flex items-baseline justify-between gap-4 text-[18px]">
            <dt className="text-ink-soft">{h.days}</dt>
            <dd className={h.time === "Closed" ? "text-ink-soft" : "font-medium"}>{h.time}</dd>
          </div>
        ))}
      </dl>
      <div className="my-6 h-px bg-ink/10" />
      <ContactButtons />
      <div className="-mx-4 mt-1">
        <Row href={brand.contact.instagram} icon={<Instagram className="size-6" strokeWidth={1.7} />}>
          Instagram
        </Row>
      </div>
    </Drawer>
  );
}
