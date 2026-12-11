// Arquivo de calendário (.ics) com os vencimentos que se repetem todo mês:
// faturas dos cartões e contas fixas. Importado no Calendário do iPhone ou no
// Google Agenda, ele avisa um dia antes, às 9h, sem o Granaa precisar de servidor
// de notificações. Formato: RFC 5545.
import { addMonths, parts, today } from "./dates";
import { currentInvoiceMonth, invoiceDueDate } from "./finance";
import { formatMoney } from "./money";
import { nextOccurrence, occurrenceDate } from "./recurring";
import type { CreditCard, RecurringTransaction } from "./types";

/** Escapa texto conforme a RFC 5545 (barra, ponto e vírgula, vírgula e quebra de linha). */
export function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Quebra linhas com mais de 75 bytes (UTF-8), continuando com um espaço. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    // a primeira linha tem 75 bytes; as seguintes, 74 mais o espaço inicial
    if (size + n > (out.length === 0 ? 75 : 74)) {
      out.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const ymd = (iso: string) => iso.replace(/-/g, "");

/**
 * Regra mensal para um dia do mês. Até o dia 28, todo mês tem o dia. Do 29 ao 31,
 * pega o último dia disponível entre 28 e o dia pedido (ex.: 31 vira 30 em abril
 * e 28 ou 29 em fevereiro), igual ao app.
 */
export function monthlyRule(day: number, untilDate?: string): string {
  const base =
    day <= 28
      ? `FREQ=MONTHLY;BYMONTHDAY=${day}`
      : `FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: day - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1`;
  return untilDate ? `${base};UNTIL=${ymd(untilDate)}` : base;
}

function event(lines: string[], o: { uid: string; start: string; rule: string; summary: string; description: string; stamp: string }) {
  lines.push(
    "BEGIN:VEVENT",
    `UID:${o.uid}`,
    `DTSTAMP:${o.stamp}`,
    `DTSTART;VALUE=DATE:${ymd(o.start)}`,
    `RRULE:${o.rule}`,
    `SUMMARY:${icsText(o.summary)}`,
    `DESCRIPTION:${icsText(o.description)}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    // evento de dia inteiro começa à meia-noite: 15 horas antes = 9h do dia anterior
    "TRIGGER:-PT15H",
    `DESCRIPTION:${icsText(o.summary)}`,
    "END:VALARM",
    "END:VEVENT",
  );
}

export function buildRemindersCalendar(
  recurring: RecurringTransaction[],
  cards: CreditCard[],
  now: string = today(),
  stamp: string = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z"),
): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Granaa//Lembretes//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Granaa",
  ];

  for (const card of cards) {
    if (card.archived) continue;
    // próximo vencimento a partir de hoje
    let month = addMonths(currentInvoiceMonth(card, now), -1);
    while (invoiceDueDate(month, card) < now) month = addMonths(month, 1);
    event(lines, {
      uid: `fatura-${card.id}@granaa`,
      start: invoiceDueDate(month, card),
      rule: monthlyRule(card.due_day),
      summary: `Vence a fatura ${card.name}`,
      description: "Lembrete do Granaa. O valor está no app, em Cartões.",
      stamp,
    });
  }

  for (const r of recurring) {
    if (r.kind !== "expense" || !r.active) continue;
    const start = nextOccurrence(r, now);
    if (!start) continue;
    const until = r.end_month ? occurrenceDate(r.end_month, r.day_of_month) : undefined;
    if (until && until < start) continue;
    event(lines, {
      uid: `recorrente-${r.id}@granaa`,
      start,
      rule: monthlyRule(r.day_of_month, until),
      summary: `Vence: ${r.description} (${formatMoney(r.amount)})`,
      description: `Conta fixa cadastrada no Granaa desde ${r.start_month.slice(5, 7)}/${parts(r.start_month).year}.`,
      stamp,
    });
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
