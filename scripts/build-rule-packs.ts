import fs from 'node:fs';
import path from 'node:path';
import type {
  AbilityData,
  AbilityScoreKey,
  ActionSlot,
  AttackKind,
  Card,
  CombatEffect,
  ConditionName,
  CreatureData,
  DamageOrHealEntry,
  DmScreenPin,
  ItemData,
  RichTextDoc,
  RuleData,
  RulePack,
  SpellData,
  StatBlockData,
} from '../src/types/models';
import {
  DND_CONDITIONS,
  buildCardPlainText,
} from '../src/components/cards/cardMeta';

const RAW_DIR = path.resolve(process.cwd(), 'data/srd-raw/2014');
const OUT_DIR = path.resolve(process.cwd(), 'public/rule-packs');
const OUT_FILE = path.join(OUT_DIR, 'srd-2014.json');

const PACK_ID = 'srd-2014';
const NOW = '2026-01-01T00:00:00.000Z';

export interface BundledRulePackFile {
  schemaVersion: 1;
  pack: RulePack;
  cards: Card[];
  defaultDmScreenPins: DmScreenPin[];
}

function readRaw<T>(filename: string): T {
  const fullPath = path.join(RAW_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Parsuje inline Markdown (***bold italic***, **bold**, *italic*, `code`)
 * do pole TipTap inline uzlů.
 */
function parseInlineMarkdown(text: string): Array<Record<string, unknown>> {
  const nodes: Array<Record<string, unknown>> = [];
  const tokenRegex = /(\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('***') && token.endsWith('***')) {
      nodes.push({
        type: 'text',
        text: token.slice(3, -3),
        marks: [{ type: 'bold' }, { type: 'italic' }],
      });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push({
        type: 'text',
        text: token.slice(2, -2),
        marks: [{ type: 'bold' }],
      });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push({
        type: 'text',
        text: token.slice(1, -1),
        marks: [{ type: 'italic' }],
      });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push({
        type: 'text',
        text: token.slice(1, -1),
        marks: [{ type: 'code' }],
      });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return nodes.filter(
    (n) => typeof n.text === 'string' && (n.text as string).length > 0,
  );
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  return /^\|?[\s:]*-{2,}[\s:]*(\|[\s:]*-{2,}[\s:]*)+\|?$/.test(line.trim());
}

function isTableRowLine(line: string): boolean {
  const t = line.trim();
  return t.startsWith('|') && t.endsWith('|') && t.length > 2;
}

/**
 * Spojí pole řádků z SRD `desc[]` tak, aby sousední řádky Markdown tabulky
 * zůstaly bez prázdných řádků (oddělené jen `\n`), zatímco běžné odstavce `\n\n`.
 */
function joinSrdDescLines(lines: string[]): string {
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    const cur = lines[i];
    if (i === 0) {
      out = cur;
      continue;
    }
    const prev = lines[i - 1];
    const bothTable =
      (isTableRowLine(prev) || isTableSeparatorLine(prev)) &&
      (isTableRowLine(cur) || isTableSeparatorLine(cur));
    out += (bothTable ? '\n' : '\n\n') + cur;
  }
  return out;
}

function stripMarkdownSyntax(text: string): string {
  return text
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .trim();
}

function extractCleanSummary(raw: string): string | undefined {
  const paragraphs = raw.replace(/\r\n/g, '\n').split(/\n\n+/);
  for (const para of paragraphs) {
    const lines = para
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    // Přeskočíme bloky, které jsou čistě nadpis nebo Markdown tabulka
    if (lines.every((l) => l.startsWith('#') || isTableRowLine(l) || isTableSeparatorLine(l))) {
      continue;
    }
    const textLines = lines.filter(
      (l) => !l.startsWith('#') && !isTableRowLine(l) && !isTableSeparatorLine(l),
    );
    if (textLines.length === 0) continue;
    const clean = stripMarkdownSyntax(textLines.join(' ')).replace(/\s+/g, ' ');
    if (clean.length > 0) {
      return clean.length > 180 ? `${clean.slice(0, 177)}…` : clean;
    }
  }
  return undefined;
}

/**
 * Plný převod SRD Markdownu (nadpisy H1–H4, GFM tabulky, odrážky, číslované seznamy,
 * citace a inline **bold** / *italic* / ***bold italic***) na nativní TipTap RichTextDoc.
 */
function textToRichDoc(raw: string): RichTextDoc {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Array<Record<string, unknown>> = [];
  let bulletItems: Array<Record<string, unknown>> = [];
  let orderedItems: Array<Record<string, unknown>> = [];

  const flushLists = () => {
    if (bulletItems.length > 0) {
      blocks.push({ type: 'bulletList', content: bulletItems });
      bulletItems = [];
    }
    if (orderedItems.length > 0) {
      blocks.push({ type: 'orderedList', content: orderedItems });
      orderedItems = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      flushLists();
      i++;
      continue;
    }

    // GFM tabulka: hlavičkový řádek + oddělovač |---|---| + datové řádky
    if (
      isTableRowLine(line) &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      flushLists();
      const headerCells = splitMarkdownTableRow(line);
      const colCount = headerCells.length;
      const tableRows: Array<Record<string, unknown>> = [];

      tableRows.push({
        type: 'tableRow',
        content: headerCells.map((cell) => {
          const inline = parseInlineMarkdown(cell);
          return {
            type: 'tableHeader',
            content: [
              {
                type: 'paragraph',
                content: inline.length > 0 ? inline : undefined,
              },
            ],
          };
        }),
      });

      i += 2; // přeskočíme hlavičku a oddělovač
      while (i < lines.length && isTableRowLine(lines[i])) {
        const rowCells = splitMarkdownTableRow(lines[i]);
        while (rowCells.length < colCount) rowCells.push('');
        tableRows.push({
          type: 'tableRow',
          content: rowCells.slice(0, colCount).map((cell) => {
            const inline = parseInlineMarkdown(cell);
            return {
              type: 'tableCell',
              content: [
                {
                  type: 'paragraph',
                  content: inline.length > 0 ? inline : undefined,
                },
              ],
            };
          }),
        });
        i++;
      }

      blocks.push({ type: 'table', content: tableRows });
      continue;
    }

    // Nadpis H1–H4 (H5+ mapujeme na H4)
    const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      flushLists();
      const level = Math.min(4, hMatch[1].length);
      const inline = parseInlineMarkdown(hMatch[2].trim());
      blocks.push({
        type: 'heading',
        attrs: { level },
        content: inline.length > 0 ? inline : [{ type: 'text', text: hMatch[2].trim() }],
      });
      i++;
      continue;
    }

    // Odrážkový seznam (- nebo *)
    const bMatch = line.match(/^[-*]\s+(.+)$/);
    if (bMatch) {
      if (orderedItems.length > 0) flushLists();
      const inline = parseInlineMarkdown(bMatch[1].trim());
      bulletItems.push({
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: inline.length > 0 ? inline : [{ type: 'text', text: bMatch[1].trim() }],
          },
        ],
      });
      i++;
      continue;
    }

    // Číslovaný seznam (1. ...)
    const oMatch = line.match(/^\d+\.\s+(.+)$/);
    if (oMatch) {
      if (bulletItems.length > 0) flushLists();
      const inline = parseInlineMarkdown(oMatch[1].trim());
      orderedItems.push({
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: inline.length > 0 ? inline : [{ type: 'text', text: oMatch[1].trim() }],
          },
        ],
      });
      i++;
      continue;
    }

    // Citace (> ...)
    const qMatch = line.match(/^>\s+(.+)$/);
    if (qMatch) {
      flushLists();
      const inline = parseInlineMarkdown(qMatch[1].trim());
      blocks.push({
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: inline.length > 0 ? inline : [{ type: 'text', text: qMatch[1].trim() }],
          },
        ],
      });
      i++;
      continue;
    }

    // Běžný odstavec s inline formátováním
    flushLists();
    const inline = parseInlineMarkdown(line);
    blocks.push({
      type: 'paragraph',
      content: inline.length > 0 ? inline : [{ type: 'text', text: line }],
    });
    i++;
  }

  flushLists();

  if (blocks.length === 0) {
    blocks.push({ type: 'paragraph' });
  }

  return { type: 'doc', content: blocks };
}

/**
 * Automatická detekce aplikovaných 5e kondic z anglického popisu SRD akce / kouzla.
 */
function detectConditionsFromText(text: string): ConditionName[] {
  const lower = text.toLowerCase();
  const found: ConditionName[] = [];

  const patterns: Array<[ConditionName, RegExp]> = [
    ['Blinded', /\b(is|becomes?|are|knocked)\s+blinded\b|\bblinded\s+for\b/],
    ['Charmed', /\b(is|becomes?|are)\s+charmed\b|\bcharmed\s+by\b/],
    ['Deafened', /\b(is|becomes?|are)\s+deafened\b|\bdeafened\s+for\b/],
    ['Exhaustion', /\blevel(?:s)?\s+of\s+exhaustion\b/],
    ['Frightened', /\b(is|becomes?|are)\s+frightened\b|\bfrightened\s+(?:of|for|until)\b/],
    ['Grappled', /\b(is|becomes?|are)\s+grappled\b/],
    ['Incapacitated', /\b(is|becomes?|are)\s+incapacitated\b/],
    ['Invisible', /\b(is|becomes?|are|turns?)\s+invisible\b/],
    ['Paralyzed', /\b(is|becomes?|are)\s+paralyzed\b|\bparalyzed\s+for\b/],
    ['Petrified', /\b(is|becomes?|are|turns?)\s+petrified\b|\bturned\s+to\s+stone\b/],
    ['Poisoned', /\b(is|becomes?|are)\s+poisoned\b|\bpoisoned\s+for\b/],
    ['Prone', /\bknocked\s+prone\b|\bfalls?\s+prone\b|\bprone\b/],
    ['Restrained', /\b(is|becomes?|are)\s+restrained\b|\brestrained\s+by\b/],
    ['Stunned', /\b(is|becomes?|are)\s+stunned\b|\bstunned\s+until\b/],
    ['Unconscious', /\bfalls?\s+unconscious\b|\b(is|becomes?)\s+unconscious\b/],
  ];

  for (const [cond, regex] of patterns) {
    if (regex.test(lower) && DND_CONDITIONS.includes(cond)) {
      found.push(cond);
    }
  }

  return found;
}

const ABILITY_WORD_TO_KEY: Record<string, AbilityScoreKey> = {
  strength: 'str',
  str: 'str',
  dexterity: 'dex',
  dex: 'dex',
  constitution: 'con',
  con: 'con',
  intelligence: 'int',
  int: 'int',
  wisdom: 'wis',
  wis: 'wis',
  charisma: 'cha',
  cha: 'cha',
};

const CONDITION_CZ_ALIASES: Record<string, string[]> = {
  blinded: ['Slepý', 'Oslepený'],
  charmed: ['Okouzlený'],
  deafened: ['Hluchý', 'Ohlušený'],
  exhaustion: ['Únava', 'Vyčerpání'],
  frightened: ['Vystrašený', 'Strach'],
  grappled: ['Chycený', 'Zápas'],
  incapacitated: ['Neschopný akce', 'Vyřazený'],
  invisible: ['Neviditelný'],
  paralyzed: ['Paralyzovaný', 'Ochrnutý'],
  petrified: ['Zkamenělý'],
  poisoned: ['Otrávený'],
  prone: ['Ležící', 'Sražený k zemi'],
  restrained: ['Znehybněný', 'Spoutaný'],
  stunned: ['Omráčený'],
  unconscious: ['V bezvědomí'],
};

const RULE_SECTION_CZ_ALIASES: Record<string, string[]> = {
  cover: ['Krytí', 'Poloviční krytí', 'Half Cover'],
  'actions-in-combat': ['Akce v boji'],
  'the-order-of-combat': ['Pořadí boje', 'Iniciativa', 'Surprise'],
  'damage-and-healing': ['Zranění a léčení', 'Death Saving Throws'],
  'ability-checks': ['Zkoušky vlastností', 'DC', 'Passive Perception'],
  'advantage-and-disadvantage': ['Výhoda a nevýhoda'],
  'saving-throws': ['Záchranné hody'],
  movement: ['Pohyb', 'Cestování', 'Skákání'],
  'the-environment': ['Pád', 'Falling', 'Světlo', 'Darkvision', 'Dušení'],
  resting: ['Odpočinek', 'Short Rest', 'Long Rest'],
  'standard-exchange-rates': ['Mince', 'Směnný kurz', 'Zlaťáky'],
  objects: ['Objekty', 'AC a HP objektů'],
  poisons: ['Jedy'],
  traps: ['Pasti'],
  diseases: ['Nemoci'],
  madness: ['Šílenství'],
};

function finalizeCard(card: Card): Card {
  card.plainText = buildCardPlainText(card);
  return card;
}

/* -------------------------------------------------------------------------- */
/* 1. Conditions & Rule Sections                                              */
/* -------------------------------------------------------------------------- */

function buildConditions(): Card[] {
  const raw = readRaw<
    Array<{ index: string; name: string; desc: string[] }>
  >('5e-SRD-Conditions.json');

  return raw.map((c) => {
    const body = textToRichDoc(c.desc.join('\n\n'));
    const summary = c.desc[0]?.replace(/^[-*]\s*/, '') ?? '';
    return finalizeCard({
      id: `${PACK_ID}:rule:condition-${c.index}`,
      type: 'rule',
      title: c.name,
      aliases: CONDITION_CZ_ALIASES[c.index] ?? [],
      tags: ['condition', 'srd'],
      scope: 'global',
      campaignId: null,
      ruleset: '5e-2014',
      rulePackId: PACK_ID,
      isSystem: true,
      summary,
      body,
      plainText: '',
      createdAt: NOW,
      updatedAt: NOW,
      data: { category: 'condition' },
    });
  });
}

function mapRuleSectionCategory(index: string): RuleData['category'] {
  if (
    [
      'the-order-of-combat',
      'movement-and-position',
      'actions-in-combat',
      'making-an-attack',
      'cover',
      'damage-and-healing',
      'mounted-combat',
      'underwater-combat',
    ].includes(index)
  ) {
    return 'combat';
  }
  if (
    [
      'ability-scores-and-modifiers',
      'advantage-and-disadvantage',
      'proficiency-bonus',
      'ability-checks',
      'using-each-ability',
      'saving-throws',
    ].includes(index)
  ) {
    return 'checks';
  }
  if (
    ['time', 'movement', 'the-environment', 'resting', 'between-adventures'].includes(
      index,
    )
  ) {
    return 'travel';
  }
  if (['what-is-a-spell', 'casting-a-spell', 'attunement'].includes(index)) {
    return 'magic';
  }
  if (['standard-exchange-rates'].includes(index)) {
    return 'economy';
  }
  return 'combat';
}

function buildRuleSections(): Card[] {
  const raw = readRaw<
    Array<{ index: string; name: string; desc: string }>
  >('5e-SRD-Rule-Sections.json');

  return raw.map((sec) => {
    const cleanedDesc = sec.desc.replace(/^##\s+[^\n]+\n+/, '').trim();
    const cleanSummary = extractCleanSummary(cleanedDesc);
    return finalizeCard({
      id: `${PACK_ID}:rule:section-${sec.index}`,
      type: 'rule',
      title: sec.name,
      aliases: RULE_SECTION_CZ_ALIASES[sec.index] ?? [],
      tags: ['rule', 'srd'],
      scope: 'global',
      campaignId: null,
      ruleset: '5e-2014',
      rulePackId: PACK_ID,
      isSystem: true,
      summary: cleanSummary,
      body: textToRichDoc(cleanedDesc),
      plainText: '',
      createdAt: NOW,
      updatedAt: NOW,
      data: { category: mapRuleSectionCategory(sec.index) },
    });
  });
}

/* -------------------------------------------------------------------------- */
/* 2. Curated DM Screen Quick Pack (12 kompaktních taháků + výchozí piny)     */
/* -------------------------------------------------------------------------- */

function buildDmScreenQuickPack(): {
  cards: Card[];
  pins: DmScreenPin[];
} {
  const defs: Array<{
    slug: string;
    title: string;
    aliases: string[];
    category: RuleData['category'];
    group: string;
    size: 'compact' | 'wide';
    summary: string;
    headers: string[];
    rows: string[][];
    notes?: string;
  }> = [
    {
      slug: 'cover-quick',
      title: 'Cover (Krytí)',
      aliases: ['Krytí', 'Half Cover', 'Three-Quarters Cover', 'Total Cover'],
      category: 'combat',
      group: 'Combat',
      size: 'compact',
      summary: 'Aplikuje se jen nejsilnější stupeň krytí (nesčítají se).',
      headers: ['Stupeň krytí', 'Bonus', 'Příklady'],
      rows: [
        ['Half Cover', '+2 AC & DEX saves', 'Nízká zeď, nábytek, jiný tvor'],
        ['Three-Quarters', '+5 AC & DEX saves', 'Střílna, mříž, silný kmen'],
        ['Total Cover', 'Nelze přímo cílit', 'Plná zeď (lze zasáhnout AoE)'],
      ],
    },
    {
      slug: 'typical-dc',
      title: 'Typical Difficulty Classes (DC)',
      aliases: ['DC tabulka', 'Obtížnost zkoušek', 'Skill Check DC'],
      category: 'checks',
      group: 'Checks & DC',
      size: 'compact',
      summary: 'Orientační obtížnosti Ability Checks v D&D 5e.',
      headers: ['Obtížnost', 'DC'],
      rows: [
        ['Very Easy', '5'],
        ['Easy', '10'],
        ['Medium', '15'],
        ['Hard', '20'],
        ['Very Hard', '25'],
        ['Nearly Impossible', '30'],
      ],
    },
    {
      slug: 'actions-in-combat-quick',
      title: 'Actions in Combat (Tahák)',
      aliases: ['Akce v boji', 'Combat Actions', 'Grapple', 'Shove'],
      category: 'combat',
      group: 'Combat',
      size: 'wide',
      summary: 'Přehled základních akcí dostupných každému tvorovi v boji.',
      headers: ['Akce', 'Efekt'],
      rows: [
        ['Attack', '1 útok (nebo Multiattack / Extra Attack), případně Grapple či Shove'],
        ['Dash', 'Získáš extra pohyb rovný tvé aktuální Speed'],
        ['Disengage', 'Tvůj pohyb po zbytek tahu nevyvolává Opportunity Attacks'],
        ['Dodge', 'Útoky proti tobě mají Disadvantage; máš Advantage na DEX saves'],
        ['Help', 'Dáš spojenci Advantage na další Ability Check nebo 1 útok (do 5 ft.)'],
        ['Hide', 'Házíš DEX (Stealth) proti Passive Perception nepřátel'],
        ['Ready', 'Připravíš akci na konkrétní spouštěč (stojí pak tvoji Reaction)'],
        ['Search / Use Object', 'Hledání (Perception/Investigation) nebo interakce s předmětem'],
      ],
    },
    {
      slug: 'conditions-quick',
      title: 'Conditions — Rychlý přehled',
      aliases: ['Stavy', 'Kondice', 'Status effects'],
      category: 'condition',
      group: 'Conditions',
      size: 'wide',
      summary: 'Zkrácený přehled 15 stavů (detail najdeš přes vyhledávání názvu kondice).',
      headers: ['Kondice', 'Hlavní efekt'],
      rows: [
        ['Blinded', 'Neuspěje zrakové checky; útoky proti mají Adv, vlastní útoky Disadv'],
        ['Charmed', 'Nemůže útočit na sesilatele; sesilatel má Adv na sociální checky'],
        ['Frightened', 'Disadv na checky a útoky, pokud vidí zdroj strachu; nemůže se přiblížit'],
        ['Grappled', 'Speed = 0 (končí, pokud je útočník Incapacitated nebo odtlačen)'],
        ['Incapacitated', 'Nemůže provádět Actions ani Reactions'],
        ['Invisible', 'Útoky proti mají Disadv, vlastní útoky mají Adv'],
        ['Paralyzed', 'Incapacitated, auto-fail STR/DEX save, útoky Adv, melee do 5 ft. = auto CRIT'],
        ['Poisoned', 'Disadvantage na Attack rolls a Ability checks'],
        ['Prone', 'Vstání = půlka Speed; vlastní útoky Disadv; melee do 5 ft. Adv, ranged Disadv'],
        ['Restrained', 'Speed = 0, útoky proti Adv, vlastní útoky & DEX saves Disadv'],
        ['Stunned', 'Incapacitated, auto-fail STR/DEX save, útoky proti mají Adv'],
        ['Unconscious', 'Incapacitated, Prone, pustí vše, auto-fail STR/DEX, melee do 5 ft. = CRIT'],
      ],
    },
    {
      slug: 'exhaustion-2014',
      title: 'Exhaustion (Únava 1–6)',
      aliases: ['Únava', 'Vyčerpání'],
      category: 'condition',
      group: 'Conditions',
      size: 'compact',
      summary: 'Efekty se sčítají (Long Rest + jídlo a voda sníží o 1 stupeň).',
      headers: ['Stupeň', 'Efekt (kumulativní)'],
      rows: [
        ['1', 'Disadvantage na Ability checks'],
        ['2', 'Poloviční Speed'],
        ['3', 'Disadvantage na Attack rolls a Saving throws'],
        ['4', 'Poloviční Hit Point Maximum'],
        ['5', 'Speed snížena na 0'],
        ['6', 'Smrt'],
      ],
    },
    {
      slug: 'falling-concentration',
      title: 'Falling, Suffocating & Concentration',
      aliases: ['Pád', 'Koncentrace', 'Dušení', 'Concentration'],
      category: 'combat',
      group: 'Combat',
      size: 'compact',
      summary: 'Nejčastější situační mechaniky během boje a průzkumu.',
      headers: ['Situace', 'Pravidlo'],
      rows: [
        ['Falling (Pád)', '1d6 bludgeoning za každých 10 ft. (max 20d6) + Prone'],
        ['Concentration', 'CON save DC 10 nebo půlka dmg (vyšší hodnota)'],
        ['Hold Breath', '1 + CON mod minut (min. 30 sekund)'],
        ['Suffocating', 'CON mod kol (min. 1), pak klesá na 0 HP (umírá)'],
        ['Squeezing', 'Těsný prostor: 2× cena pohybu, útoky Disadv, proti Adv'],
      ],
    },
    {
      slug: 'vision-light',
      title: 'Vision, Obscurement & Light',
      aliases: ['Světlo', 'Tma', 'Darkvision', 'Pochodeň', 'Lucerna'],
      category: 'travel',
      group: 'Travel & Rest',
      size: 'wide',
      summary: 'Zdroje světla a vliv viditelnosti na hody.',
      headers: ['Zdroj / Stav', 'Dosah / Efekt', 'Trvání'],
      rows: [
        ['Lightly Obscured (Dim Light, mlha)', 'Disadvantage na zrakové Perception checky', '—'],
        ['Heavily Obscured (Darkness, hustá mlha)', 'Efektivně stav Blinded při snaze něco vidět', '—'],
        ['Candle (Svíčka)', '5 ft. Bright / +5 ft. Dim', '1 hodina'],
        ['Torch / Light cantrip', '20 ft. Bright / +20 ft. Dim', '1 hodina'],
        ['Hooded Lantern', '30 ft. Bright / +30 ft. Dim (zavřená 5 ft. Dim)', '6 hodin (1 pint oleje)'],
        ['Bullseye Lantern', '60 ft. kužel Bright / +60 ft. Dim', '6 hodin'],
      ],
    },
    {
      slug: 'travel-pace',
      title: 'Travel Pace & Resting',
      aliases: ['Cestování', 'Rychlost cestování', 'Short Rest', 'Long Rest'],
      category: 'travel',
      group: 'Travel & Rest',
      size: 'compact',
      summary: 'Rychlost cestování (8 hodin/den; další hodina = CON save DC 10 + hodina).',
      headers: ['Tempo', 'Za hodinu / Za den', 'Efekt'],
      rows: [
        ['Fast', '4 míle / 30 mil', '-5 Passive Perception'],
        ['Normal', '3 míle / 24 mil', '—'],
        ['Slow', '2 míle / 18 mil', 'Lze používat Stealth'],
        ['Short Rest', '≥ 1 hodina', 'Utrácení Hit Dice, obnova short-rest schopností'],
        ['Long Rest', '≥ 8 hodin (max 1× za 24 h)', 'Plné HP, půlka max Hit Dice, všechny sloty'],
      ],
    },
    {
      slug: 'object-ac-hp',
      title: 'Object AC & Hit Points',
      aliases: ['Objekty', 'Rozbití dveří', 'AC dveří'],
      category: 'combat',
      group: 'Combat',
      size: 'wide',
      summary: 'Rychlé určení AC a HP předmětů (dveře, truhla, zámek, řetěz).',
      headers: ['Materiál / Velikost', 'AC / Fragile HP', 'Resilient HP'],
      rows: [
        ['Látka, papír, lano', 'AC 11', '—'],
        ['Křišťál, sklo, led', 'AC 13', '—'],
        ['Dřevo, kost', 'AC 15', '—'],
        ['Kámen', 'AC 17', '—'],
        ['Železo, ocel / Mithral / Adamantine', 'AC 19 / 21 / 23', '—'],
        ['Tiny (láhev, zámek)', '2 (1d4) HP', '5 (2d4) HP'],
        ['Small (truhla, loutna)', '3 (1d6) HP', '10 (3d6) HP'],
        ['Medium (sud, lustr)', '4 (1d8) HP', '18 (4d8) HP'],
        ['Large (vůz, okno 10×10 ft.)', '5 (1d10) HP', '27 (5d10) HP'],
      ],
    },
    {
      slug: 'exchange-lifestyle',
      title: 'Mince & Lifestyle Expenses',
      aliases: ['Mince', 'Směnný kurz', 'Životní styl', 'Peníze'],
      category: 'economy',
      group: 'Economy',
      size: 'compact',
      summary: '1 pp = 10 gp = 20 ep = 100 sp = 1 000 cp.',
      headers: ['Životní styl', 'Cena / den'],
      rows: [
        ['Wretched / Squalid', '0 / 1 sp'],
        ['Poor', '2 sp'],
        ['Modest', '1 gp'],
        ['Comfortable', '2 gp'],
        ['Wealthy', '4 gp'],
        ['Aristocratic', '10+ gp'],
      ],
    },
    {
      slug: 'lodging-meals-services',
      title: 'Hospoda, Ubytování & Služby',
      aliases: ['Ceny v hospodě', 'Jídlo', 'Nocleh', 'Pivo', 'Služby', 'Lodging'],
      category: 'economy',
      group: 'Economy',
      size: 'wide',
      summary: 'Typické ceny ve městě a hospodě (orientační 5e tabulka pro DM).',
      headers: ['Položka / Služba', 'Poor / Modest', 'Comfortable / Wealthy'],
      rows: [
        ['Nocleh v hospodě (noc)', '1 sp / 5 sp', '8 sp / 2 gp'],
        ['Jídlo (porce)', '6 cp / 3 sp', '5 sp / 8 sp'],
        ['Pivo (korbel / džbán)', '4 cp / 2 sp', '—'],
        ['Víno (běžné džbán / kvalitní lahev)', '2 sp', '10 gp'],
        ['Ustájení koně + krmivo (den)', '5 sp', '—'],
        ['Kočár ve městě / mezi městy', '1 cp', '3 cp za míli'],
        ['Nájemný pomocník (nekvalifikovaný / mistr)', '2 sp / den', '2 gp / den'],
        ['Posel (Messenger)', '2 cp za míli', '—'],
        ['Potion of Healing (2d4+2 HP)', '50 gp', 'Greater (4d4+4): ~250–500 gp'],
      ],
    },
    {
      slug: 'skills-by-ability',
      title: 'Skills & Abilities (Přehled)',
      aliases: ['Dovednosti', 'Skilly', 'Atributy'],
      category: 'checks',
      group: 'Checks & DC',
      size: 'wide',
      summary: 'Všech 18 dovedností rozdělených podle základního atributu.',
      headers: ['Atribut', 'Dovednosti (Skills)'],
      rows: [
        ['STR', 'Athletics'],
        ['DEX', 'Acrobatics, Sleight of Hand, Stealth'],
        ['INT', 'Arcana, History, Investigation, Nature, Religion'],
        ['WIS', 'Animal Handling, Insight, Medicine, Perception, Survival'],
        ['CHA', 'Deception, Intimidation, Performance, Persuasion'],
      ],
    },
  ];

  const cards: Card[] = [];
  const pins: DmScreenPin[] = [];

  defs.forEach((d, idx) => {
    const id = `dm-screen-2014:rule:${d.slug}`;
    cards.push(
      finalizeCard({
        id,
        type: 'rule',
        title: d.title,
        aliases: d.aliases,
        tags: ['dm-screen', 'quick-ref'],
        scope: 'global',
        campaignId: null,
        ruleset: '5e-2014',
        rulePackId: PACK_ID,
        isSystem: true,
        summary: d.summary,
        body: textToRichDoc(d.notes ?? ''),
        plainText: '',
        createdAt: NOW,
        updatedAt: NOW,
        data: {
          category: d.category,
          quickTable: {
            headers: d.headers,
            rows: d.rows,
          },
        },
      }),
    );

    pins.push({
      id: `dm-screen-pin:${d.slug}`,
      cardId: id,
      order: idx + 1,
      size: d.size,
      group: d.group,
    });
  });

  return { cards, pins };
}

/* -------------------------------------------------------------------------- */
/* 3. Equipment & Magic Items                                                 */
/* -------------------------------------------------------------------------- */

interface RawEquipment {
  index: string;
  name: string;
  equipment_category?: { index: string; name: string };
  weapon_category?: string;
  weapon_range?: string;
  armor_category?: string;
  armor_class?: { base: number; dex_bonus: boolean; max_bonus?: number };
  str_minimum?: number;
  stealth_disadvantage?: boolean;
  cost?: { quantity: number; unit: string };
  weight?: number;
  damage?: { damage_dice: string; damage_type?: { index: string; name: string } };
  two_handed_damage?: {
    damage_dice: string;
    damage_type?: { index: string; name: string };
  };
  range?: { normal: number; long?: number };
  throw_range?: { normal: number; long?: number };
  properties?: Array<{ index: string; name: string }>;
  desc?: string[];
  special?: string[];
}

interface WeaponLookupEntry {
  cardId: string;
  damageDice: string;
}

function buildItems(): { cards: Card[]; weaponMap: Map<string, WeaponLookupEntry> } {
  const equipRaw = readRaw<RawEquipment[]>('5e-SRD-Equipment.json');
  const magicRaw = readRaw<
    Array<{
      index: string;
      name: string;
      equipment_category?: { name: string };
      rarity?: { name: string };
      desc?: string[];
    }>
  >('5e-SRD-Magic-Items.json');

  const cards: Card[] = [];
  const seenIds = new Set<string>();
  const weaponMap = new Map<string, WeaponLookupEntry>();

  for (const eq of equipRaw) {
    const id = `${PACK_ID}:item:${eq.index}`;
    seenIds.add(id);

    const catIndex = eq.equipment_category?.index;
    const catName = eq.equipment_category?.name ?? 'Equipment';
    const propNames = (eq.properties ?? []).map((p) => p.name);
    const propIndices = new Set((eq.properties ?? []).map((p) => p.index));

    // Zbroj přidá přehledné AC info do properties
    const extraProps: string[] = [...propNames];
    if (catIndex === 'armor' && eq.armor_class) {
      const ac = eq.armor_class;
      if (eq.armor_category === 'Shield') {
        extraProps.unshift(`+${ac.base} AC`);
      } else {
        const dexStr = ac.dex_bonus
          ? ac.max_bonus
            ? ` + DEX (max ${ac.max_bonus})`
            : ' + DEX'
          : '';
        extraProps.unshift(`AC ${ac.base}${dexStr}`);
      }
      if (eq.str_minimum && eq.str_minimum > 0) {
        extraProps.push(`STR ${eq.str_minimum}`);
      }
      if (eq.stealth_disadvantage) {
        extraProps.push('Stealth Disadvantage');
      }
    }

    let effect: CombatEffect | undefined;
    if (catIndex === 'weapon' && eq.damage?.damage_dice) {
      const isRanged = eq.weapon_range === 'Ranged';
      const ability = propIndices.has('finesse')
        ? 'finesse'
        : isRanged
          ? 'dex'
          : 'str';

      const rangeParts: string[] = [];
      if (eq.range?.normal) {
        rangeParts.push(
          eq.range.long
            ? `${eq.range.normal}/${eq.range.long} ft.`
            : `${eq.range.normal} ft.`,
        );
      }
      if (eq.throw_range?.normal) {
        rangeParts.push(
          `thrown ${eq.throw_range.normal}/${eq.throw_range.long ?? eq.throw_range.normal} ft.`,
        );
      }

      const dmgRows: DamageOrHealEntry[] = [
        {
          dice: eq.damage.damage_dice,
          type: (eq.damage.damage_type?.index ?? 'bludgeoning').toLowerCase(),
          addAbilityMod: true,
          trigger: 'on-hit',
        },
      ];

      if (eq.two_handed_damage?.damage_dice) {
        dmgRows.push({
          dice: eq.two_handed_damage.damage_dice,
          type: (
            eq.two_handed_damage.damage_type?.index ??
            eq.damage.damage_type?.index ??
            'slashing'
          ).toLowerCase(),
          addAbilityMod: true,
          trigger: 'versatile-2h',
        });
      }

      effect = {
        reachOrRange: rangeParts.join(' · ') || '5 ft.',
        attack: {
          kind: isRanged ? 'ranged-weapon' : 'melee-weapon',
          mode: 'auto',
          ability,
          magicBonus: 0,
        },
        damageOrHeal: dmgRows,
        conditions: [],
      };

      weaponMap.set(eq.name.toLowerCase(), {
        cardId: id,
        damageDice: eq.damage.damage_dice.replace(/\s+/g, '').toLowerCase(),
      });
    }

    const bodyLines = [...(eq.desc ?? []), ...(eq.special ?? [])];
    const itemData: ItemData = {
      category:
        catIndex === 'weapon' && eq.weapon_category
          ? `${eq.weapon_category} ${eq.weapon_range ?? ''} Weapon`.trim()
          : catIndex === 'armor' && eq.armor_category
            ? `${eq.armor_category} Armor`
            : catName,
      cost: eq.cost ? `${eq.cost.quantity} ${eq.cost.unit}` : undefined,
      weight: eq.weight !== undefined ? `${eq.weight} lb.` : undefined,
      properties: extraProps.length > 0 ? extraProps.join(', ') : undefined,
      effect,
    };

    cards.push(
      finalizeCard({
        id,
        type: 'item',
        title: eq.name,
        aliases: [],
        tags: ['srd', slugify(catName)],
        scope: 'global',
        campaignId: null,
        ruleset: '5e-2014',
        rulePackId: PACK_ID,
        isSystem: true,
        summary: bodyLines[0]?.slice(0, 160),
        body: textToRichDoc(bodyLines.join('\n\n')),
        plainText: '',
        createdAt: NOW,
        updatedAt: NOW,
        data: itemData,
      }),
    );
  }

  // Magic Items
  const POTION_HEAL_MAP: Record<string, string> = {
    'potion-of-healing': '2d4 + 2',
    'potion-of-healing-common': '2d4 + 2',
    'potion-of-healing-greater': '4d4 + 4',
    'potion-of-healing-superior': '8d4 + 8',
    'potion-of-healing-supreme': '10d4 + 20',
  };

  for (const mi of magicRaw) {
    const baseId = `${PACK_ID}:item:${mi.index}`;
    const id = seenIds.has(baseId) ? `${PACK_ID}:item:magic-${mi.index}` : baseId;
    seenIds.add(id);

    const descLines = mi.desc ?? [];
    const headerLine = descLines[0] ?? '';
    const requiresAttunement = /requires attunement/i.test(headerLine);
    const bodyText =
      joinSrdDescLines(descLines.slice(1)) || joinSrdDescLines(descLines);

    let effect: CombatEffect | undefined;
    if (POTION_HEAL_MAP[mi.index]) {
      effect = {
        damageOrHeal: [
          {
            dice: POTION_HEAL_MAP[mi.index],
            type: 'healing',
            addAbilityMod: false,
            trigger: 'always',
          },
        ],
        conditions: [],
      };
    }

    const itemData: ItemData = {
      category: mi.equipment_category?.name ?? 'Magic Item',
      rarity: mi.rarity?.name,
      attunement: requiresAttunement,
      effect,
    };

    cards.push(
      finalizeCard({
        id,
        type: 'item',
        title: mi.name,
        aliases: mi.index === 'potion-of-healing' ? ['Léčivý lektvar', 'Healing Potion'] : [],
        tags: ['srd', 'magic-item'],
        scope: 'global',
        campaignId: null,
        ruleset: '5e-2014',
        rulePackId: PACK_ID,
        isSystem: true,
        summary: headerLine || undefined,
        body: textToRichDoc(bodyText),
        plainText: '',
        createdAt: NOW,
        updatedAt: NOW,
        data: itemData,
      }),
    );
  }

  return { cards, weaponMap };
}

/* -------------------------------------------------------------------------- */
/* 4. Spells (319)                                                            */
/* -------------------------------------------------------------------------- */

interface RawSpell {
  index: string;
  name: string;
  level: number;
  school: { name: string };
  casting_time: string;
  range: string;
  components: string[];
  material?: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  classes: Array<{ name: string }>;
  desc: string[];
  higher_level?: string[];
  attack_type?: 'melee' | 'ranged';
  area_of_effect?: { type: string; size: number };
  dc?: {
    dc_type?: { index: string; name: string };
    dc_success?: string;
  };
  damage?:
    | {
        damage_type?: { index: string; name: string };
        damage_at_slot_level?: Record<string, string>;
        damage_at_character_level?: Record<string, string>;
      }
    | Array<{
        damage_type?: { index: string; name: string };
        damage_at_slot_level?: Record<string, string>;
        damage_at_character_level?: Record<string, string>;
      }>;
  heal_at_slot_level?: Record<string, string>;
}

function buildSpells(): { cards: Card[]; spellIdByIndex: Map<string, string> } {
  const raw = readRaw<RawSpell[]>('5e-SRD-Spells.json');
  const cards: Card[] = [];
  const spellIdByIndex = new Map<string, string>();

  for (const sp of raw) {
    const id = `${PACK_ID}:spell:${sp.index}`;
    spellIdByIndex.set(sp.index, id);

    const fullText = joinSrdDescLines(sp.desc);
    const damageOrHeal: DamageOrHealEntry[] = [];

    const damageEntries = Array.isArray(sp.damage)
      ? sp.damage
      : sp.damage
        ? [sp.damage]
        : [];

    for (const dmgItem of damageEntries) {
      const slotMap =
        dmgItem.damage_at_slot_level ?? dmgItem.damage_at_character_level;
      const baseDice = slotMap
        ? slotMap[String(sp.level)] ?? Object.values(slotMap)[0]
        : undefined;
      if (baseDice) {
        const dmgType = (dmgItem.damage_type?.index ?? 'force')
          .toLowerCase()
          .split(/\s+/)[0];
        damageOrHeal.push({
          dice: baseDice.replace(/\s*\+\s*MOD/i, ''),
          type: dmgType,
          addAbilityMod: /\+\s*MOD/i.test(baseDice),
          abilityOverride: 'spellcasting',
          trigger: sp.attack_type
            ? 'on-hit'
            : sp.dc
              ? 'on-failed-save'
              : 'always',
        });
      }
    }

    if (sp.heal_at_slot_level) {
      const baseHeal =
        sp.heal_at_slot_level[String(sp.level)] ??
        Object.values(sp.heal_at_slot_level)[0];
      if (baseHeal) {
        damageOrHeal.push({
          dice: baseHeal.replace(/\s*\+\s*MOD/i, ''),
          type: 'healing',
          addAbilityMod: /\+\s*MOD/i.test(baseHeal),
          abilityOverride: 'spellcasting',
          trigger: 'always',
        });
      }
    }

    const conditions = detectConditionsFromText(fullText);
    const dcKey = sp.dc?.dc_type?.index
      ? ABILITY_WORD_TO_KEY[sp.dc.dc_type.index.toLowerCase()]
      : undefined;

    const effect: CombatEffect = {
      areaOfEffect: sp.area_of_effect
        ? `${sp.area_of_effect.size} ft. ${sp.area_of_effect.type}`
        : undefined,
      attack: sp.attack_type
        ? {
            kind: sp.attack_type === 'melee' ? 'melee-spell' : 'ranged-spell',
            mode: 'auto',
            ability: 'spellcasting',
            magicBonus: 0,
          }
        : undefined,
      save: dcKey
        ? {
            targetSave: dcKey,
            onSuccess: sp.dc?.dc_success === 'half' ? 'half' : 'none',
            dcMode: 'auto',
            dcAbility: 'spellcasting',
          }
        : undefined,
      damageOrHeal,
      conditions,
    };

    const componentsStr =
      sp.components.join(', ') + (sp.material ? ` (${sp.material})` : '');

    const spellData: SpellData = {
      level: sp.level,
      school: sp.school.name,
      castingTime: sp.casting_time,
      range: sp.range,
      components: componentsStr,
      duration: sp.duration,
      concentration: sp.concentration,
      ritual: sp.ritual,
      classes: sp.classes.map((c) => c.name),
      higherLevels: sp.higher_level?.join('\n\n') || undefined,
      effect,
    };

    cards.push(
      finalizeCard({
        id,
        type: 'spell',
        title: sp.name,
        aliases: [],
        tags: ['srd', sp.school.name.toLowerCase(), sp.level === 0 ? 'cantrip' : `lvl-${sp.level}`],
        scope: 'global',
        campaignId: null,
        ruleset: '5e-2014',
        rulePackId: PACK_ID,
        isSystem: true,
        body: textToRichDoc(fullText),
        plainText: '',
        createdAt: NOW,
        updatedAt: NOW,
        data: spellData,
      }),
    );
  }

  return { cards, spellIdByIndex };
}

/* -------------------------------------------------------------------------- */
/* 5. Monsters (334) + Abilities (sdílené vs. dílčí hiddenInCatalog)          */
/* -------------------------------------------------------------------------- */

interface RawMonsterAction {
  name: string;
  desc: string;
  attack_bonus?: number;
  dc?: {
    dc_type?: { index: string; name: string };
    dc_value?: number;
    success_type?: string;
  };
  damage?: Array<{
    damage_dice?: string;
    damage_type?: { index: string; name: string };
    choose?: number;
    from?: {
      options?: Array<{
        damage_dice?: string;
        damage_type?: { index: string; name: string };
        notes?: string;
      }>;
    };
  }>;
  usage?: {
    type?: string;
    times?: number;
    dice?: string;
    min_value?: number;
    rest_types?: string[];
  };
  spellcasting?: {
    ability?: { index: string };
    slots?: Record<string, number>;
    spells?: Array<{ name: string; level: number; url: string }>;
  };
}

interface RawMonster {
  index: string;
  name: string;
  size: string;
  type: string;
  subtype?: string;
  alignment?: string;
  armor_class: Array<{
    type: string;
    value: number;
    armor?: Array<{ name: string }>;
    spell?: { name: string };
    condition?: { name: string };
    desc?: string;
  }>;
  hit_points: number;
  hit_points_roll?: string;
  hit_dice?: string;
  speed: Record<string, string | boolean>;
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
  proficiencies?: Array<{
    value: number;
    proficiency: { index: string; name: string };
  }>;
  damage_vulnerabilities?: string[];
  damage_resistances?: string[];
  damage_immunities?: string[];
  condition_immunities?: Array<{ name: string }>;
  senses?: Record<string, string | number>;
  languages?: string;
  challenge_rating: number;
  proficiency_bonus?: number;
  xp?: number;
  special_abilities?: RawMonsterAction[];
  actions?: RawMonsterAction[];
  reactions?: RawMonsterAction[];
  legendary_actions?: RawMonsterAction[];
}

function formatUsage(u?: RawMonsterAction['usage']): string | undefined {
  if (!u || !u.type) return undefined;
  if (u.type === 'recharge on roll' && u.min_value) {
    return u.min_value === 6 ? 'Recharge 6' : `Recharge ${u.min_value}–6`;
  }
  if (u.type === 'per day' && u.times) {
    return `${u.times}/Day`;
  }
  if (u.type === 'recharge after rest' && u.rest_types?.length) {
    return `1/${u.rest_types.map((r) => `${r[0].toUpperCase()}${r.slice(1)}`).join(' or ')} Rest`;
  }
  return undefined;
}

function formatCr(cr: number, xp?: number): string {
  const crStr =
    cr === 0.125 ? '1/8' : cr === 0.25 ? '1/4' : cr === 0.5 ? '1/2' : String(cr);
  return xp !== undefined ? `${crStr} (${xp.toLocaleString('en-US')} XP)` : crStr;
}

function parseMonsterActionEffect(entry: RawMonsterAction): CombatEffect {
  const desc = entry.desc ?? '';

  // Attack kind & reach/range z oficiálního 5e textu
  let kind: AttackKind | undefined;
  if (/Melee or Ranged Weapon Attack/i.test(desc)) kind = 'melee-weapon';
  else if (/Melee Weapon Attack/i.test(desc)) kind = 'melee-weapon';
  else if (/Ranged Weapon Attack/i.test(desc)) kind = 'ranged-weapon';
  else if (/Melee Spell Attack/i.test(desc)) kind = 'melee-spell';
  else if (/Ranged Spell Attack/i.test(desc)) kind = 'ranged-spell';

  const reachMatch = desc.match(/reach\s+([0-9]+\s*ft\.)/i);
  const rangeMatch = desc.match(/range\s+([0-9]+(?:\/[0-9]+)?\s*ft\.)/i);
  const withinMatch = desc.match(/within\s+([0-9]+\s*(?:feet|ft\.))/i);
  const reachOrRange = [reachMatch?.[1], rangeMatch?.[1]]
    .filter(Boolean)
    .join(' / ') || withinMatch?.[1]?.replace('feet', 'ft.');

  const aoeMatch = desc.match(
    /(\d+)[- ]foot[- ](cone|line|sphere|cube|radius|cylinder)/i,
  );
  const areaOfEffect = aoeMatch
    ? `${aoeMatch[1]} ft. ${aoeMatch[2].toLowerCase()}`
    : undefined;

  // Save DC: buď ze strukturovaného `entry.dc`, nebo vyparsované z textu ("DC 11 Strength saving throw")
  let saveBlock: CombatEffect['save'];
  if (entry.dc?.dc_type?.index && entry.dc.dc_value) {
    const key = ABILITY_WORD_TO_KEY[entry.dc.dc_type.index.toLowerCase()];
    if (key) {
      saveBlock = {
        targetSave: key,
        onSuccess:
          entry.dc.success_type === 'half' || /half as much damage/i.test(desc)
            ? 'half'
            : 'none',
        dcMode: 'fixed',
        dcAbility: 'con',
        fixedDc: entry.dc.dc_value,
      };
    }
  } else {
    const textDc = desc.match(
      /DC\s+(\d+)\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+saving\s+throw/i,
    );
    if (textDc) {
      const key = ABILITY_WORD_TO_KEY[textDc[2].toLowerCase()];
      if (key) {
        saveBlock = {
          targetSave: key,
          onSuccess: /half as much damage/i.test(desc) ? 'half' : 'none',
          dcMode: 'fixed',
          dcAbility: 'con',
          fixedDc: Number(textDc[1]),
        };
      }
    }
  }

  // Damage položky (vč. damage.choose jako 1H vs 2H nebo výběr elementu)
  const damageOrHeal: DamageOrHealEntry[] = [];
  for (const dmg of entry.damage ?? []) {
    if (dmg.damage_dice) {
      damageOrHeal.push({
        dice: dmg.damage_dice.replace(/\+/g, ' + ').replace(/\s+/g, ' ').trim(),
        type: (dmg.damage_type?.index ?? 'bludgeoning').toLowerCase(),
        addAbilityMod: false, // U monster fixní vzorec už obsahuje mod ze SRD
        trigger:
          entry.attack_bonus !== undefined
            ? 'on-hit'
            : saveBlock
              ? 'on-failed-save'
              : 'always',
      });
    } else if (dmg.from?.options && dmg.from.options.length > 0) {
      for (const opt of dmg.from.options) {
        if (!opt.damage_dice) continue;
        const isTwoHanded = /two handed/i.test(opt.notes ?? '');
        damageOrHeal.push({
          dice: opt.damage_dice.replace(/\+/g, ' + ').replace(/\s+/g, ' ').trim(),
          type: (opt.damage_type?.index ?? 'slashing').toLowerCase(),
          addAbilityMod: false,
          trigger: isTwoHanded ? 'versatile-2h' : 'on-hit',
        });
      }
    }
  }

  // Doplňkový damage při failed save schovaný jen v textu (např. Giant Spider: "taking 9 (2d8) poison damage on a failed save")
  if (saveBlock && entry.attack_bonus !== undefined) {
    const extraSaveDmg = desc.match(
      /taking\s+\d+\s+\((\d+d\d+(?:\s*[+-]\s*\d+)?)\)\s+(acid|cold|fire|force|lightning|necrotic|poison|psychic|radiant|thunder|bludgeoning|piercing|slashing)\s+damage/i,
    );
    if (extraSaveDmg) {
      const alreadyPresent = damageOrHeal.some(
        (d) =>
          d.type === extraSaveDmg[2].toLowerCase() &&
          d.dice.replace(/\s+/g, '') === extraSaveDmg[1].replace(/\s+/g, ''),
      );
      if (!alreadyPresent) {
        damageOrHeal.push({
          dice: extraSaveDmg[1],
          type: extraSaveDmg[2].toLowerCase(),
          addAbilityMod: false,
          trigger: 'on-failed-save',
        });
      }
    }
  }

  return {
    reachOrRange,
    areaOfEffect,
    attack:
      entry.attack_bonus !== undefined
        ? {
            kind: kind ?? 'melee-weapon',
            mode: 'fixed',
            ability: 'str',
            fixedToHit: entry.attack_bonus,
          }
        : undefined,
    save: saveBlock,
    damageOrHeal,
    conditions: detectConditionsFromText(desc),
  };
}

function buildMonstersAndAbilities(
  weaponMap: Map<string, WeaponLookupEntry>,
  spellIdByIndex: Map<string, string>,
): { creatureCards: Card[]; abilityCards: Card[] } {
  const monstersRaw = readRaw<RawMonster[]>('5e-SRD-Monsters.json');

  // 1. Průchod: spočítáme, které čistě identické (slot + name + desc) schopnosti sdílí ≥ 3 monstra -> z nich uděláme viditelné sdílené SRD karty!
  const sigCount = new Map<string, number>();
  const makeSig = (slot: ActionSlot, a: RawMonsterAction) =>
    `${slot}|${a.name.trim()}|${(a.desc ?? '').trim()}`;

  for (const m of monstersRaw) {
    for (const t of m.special_abilities ?? []) {
      if (t.spellcasting) continue;
      const sig = makeSig('trait', t);
      sigCount.set(sig, (sigCount.get(sig) ?? 0) + 1);
    }
    for (const r of m.reactions ?? []) {
      const sig = makeSig('reaction', r);
      sigCount.set(sig, (sigCount.get(sig) ?? 0) + 1);
    }
  }

  const sharedAbilityIdBySig = new Map<string, string>();
  const abilityCards: Card[] = [];
  const usedAbilityIds = new Set<string>();

  const registerAbilityCard = (
    monsterIndex: string,
    slot: ActionSlot,
    entry: RawMonsterAction,
  ): string => {
    const sig = makeSig(slot, entry);
    const isShared = (sigCount.get(sig) ?? 0) >= 3;

    if (isShared && sharedAbilityIdBySig.has(sig)) {
      return sharedAbilityIdBySig.get(sig)!;
    }

    const slug = slugify(entry.name) || 'ability';
    let id = isShared
      ? `${PACK_ID}:ability:shared-${slot}-${slug}`
      : `${PACK_ID}:ability:${monsterIndex}--${slot}-${slug}`;

    let suffix = 2;
    while (usedAbilityIds.has(id)) {
      id = `${id}-${suffix++}`;
    }
    usedAbilityIds.add(id);

    if (isShared) {
      sharedAbilityIdBySig.set(sig, id);
    }

    const effect = parseMonsterActionEffect(entry);
    const abilityData: AbilityData = {
      slot,
      usage: formatUsage(entry.usage),
      effect,
    };

    abilityCards.push(
      finalizeCard({
        id,
        type: 'ability',
        title: entry.name,
        aliases: [],
        tags: isShared ? ['srd', 'shared-ability', slot] : ['srd', 'monster-ability', slot],
        scope: 'global',
        campaignId: null,
        ruleset: '5e-2014',
        rulePackId: PACK_ID,
        isSystem: true,
        hiddenInCatalog: !isShared,
        body: textToRichDoc(entry.desc ?? ''),
        plainText: '',
        createdAt: NOW,
        updatedAt: NOW,
        data: abilityData,
      }),
    );

    return id;
  };

  const creatureCards: Card[] = [];

  for (const m of monstersRaw) {
    // AC
    const primaryAc = m.armor_class[0];
    let acStr = primaryAc ? String(primaryAc.value) : '10';
    if (primaryAc) {
      if (primaryAc.type === 'natural') acStr += ' (natural armor)';
      else if (primaryAc.armor?.length) {
        acStr += ` (${primaryAc.armor.map((a) => a.name).join(', ')})`;
      } else if (primaryAc.spell?.name) {
        acStr += ` (${primaryAc.spell.name})`;
      } else if (primaryAc.desc) {
        acStr += ` (${primaryAc.desc})`;
      }
    }

    // Speed
    const speedStr = Object.entries(m.speed)
      .filter(([, v]) => v !== false && v !== '')
      .map(([k, v]) => (k === 'walk' ? String(v) : `${k} ${v}`))
      .join(', ');

    // Saving throws & Skills
    const saves: string[] = [];
    const skills: string[] = [];
    for (const p of m.proficiencies ?? []) {
      const idx = p.proficiency.index;
      if (idx.startsWith('saving-throw-')) {
        const ab = idx.replace('saving-throw-', '').toUpperCase();
        saves.push(`${ab} +${p.value}`);
      } else if (idx.startsWith('skill-')) {
        const sk = p.proficiency.name.replace(/^Skill:\s*/i, '');
        skills.push(`${sk} +${p.value}`);
      }
    }

    // Senses
    const sensesStr = m.senses
      ? Object.entries(m.senses)
          .map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`)
          .join(', ')
      : undefined;

    // Spellcasting + napojené SRD spelly
    let spellcastingAbility: 'int' | 'wis' | 'cha' | undefined;
    let spellSlots: Record<string, number> | undefined;
    const spellCardIds: string[] = [];
    const itemCardIds: string[] = [];
    const abilityCardIds: string[] = [];

    for (const t of m.special_abilities ?? []) {
      if (t.spellcasting) {
        const abIdx = t.spellcasting.ability?.index?.toLowerCase();
        if (abIdx === 'int' || abIdx === 'wis' || abIdx === 'cha') {
          spellcastingAbility = abIdx;
        }
        if (t.spellcasting.slots && Object.keys(t.spellcasting.slots).length > 0) {
          spellSlots = t.spellcasting.slots;
        }
        for (const sp of t.spellcasting.spells ?? []) {
          const spIndex = sp.url.split('/').pop();
          if (spIndex && spellIdByIndex.has(spIndex)) {
            const spId = spellIdByIndex.get(spIndex)!;
            if (!spellCardIds.includes(spId)) spellCardIds.push(spId);
          }
        }
        // Pokud má i důležitý text k spellcastingu (např. Innate Spellcasting), necháme jako trait pokud nemá spelly
        if (spellCardIds.length === 0) {
          abilityCardIds.push(registerAbilityCard(m.index, 'trait', t));
        }
        continue;
      }
      abilityCardIds.push(registerAbilityCard(m.index, 'trait', t));
    }

    // Actions: chytré párování na SRD Weapon Item, pokud sedí název I základní kostky damage a nemá speciální save/extra dmg
    for (const act of m.actions ?? []) {
      const weaponMatch = weaponMap.get(act.name.toLowerCase());
      const firstDmgDice = act.damage?.[0]?.damage_dice
        ?.split(/[+-]/)[0]
        ?.replace(/\s+/g, '')
        ?.toLowerCase();
      const hasOnlySingleStdDamage =
        (act.damage?.length ?? 0) === 1 &&
        !act.dc &&
        !/saving throw/i.test(act.desc ?? '');

      if (
        weaponMatch &&
        hasOnlySingleStdDamage &&
        firstDmgDice === weaponMatch.damageDice
      ) {
        if (!itemCardIds.includes(weaponMatch.cardId)) {
          itemCardIds.push(weaponMatch.cardId);
        }
      } else {
        abilityCardIds.push(registerAbilityCard(m.index, 'action', act));
      }
    }

    for (const r of m.reactions ?? []) {
      abilityCardIds.push(registerAbilityCard(m.index, 'reaction', r));
    }

    for (const leg of m.legendary_actions ?? []) {
      abilityCardIds.push(registerAbilityCard(m.index, 'legendary', leg));
    }

    const statBlock: StatBlockData = {
      size: m.size,
      creatureType: m.subtype ? `${m.type} (${m.subtype})` : m.type,
      alignment: m.alignment,
      ac: acStr,
      hp: m.hit_points_roll
        ? `${m.hit_points} (${m.hit_points_roll})`
        : String(m.hit_points),
      maxHpNumeric: m.hit_points,
      speed: speedStr || '30 ft.',
      abilities: {
        str: m.strength,
        dex: m.dexterity,
        con: m.constitution,
        int: m.intelligence,
        wis: m.wisdom,
        cha: m.charisma,
      },
      cr: formatCr(m.challenge_rating, m.xp),
      proficiencyBonus: m.proficiency_bonus,
      spellcastingAbility,
      spellSlots,
      savingThrows: saves.length ? saves.join(', ') : undefined,
      skills: skills.length ? skills.join(', ') : undefined,
      vulnerabilities: m.damage_vulnerabilities?.length
        ? m.damage_vulnerabilities.join(', ')
        : undefined,
      resistances: m.damage_resistances?.length
        ? m.damage_resistances.join(', ')
        : undefined,
      immunities: m.damage_immunities?.length
        ? m.damage_immunities.join(', ')
        : undefined,
      conditionImmunities: m.condition_immunities?.length
        ? m.condition_immunities.map((c) => c.name).join(', ')
        : undefined,
      senses: sensesStr,
      languages: m.languages || undefined,
    };

    const creatureData: CreatureData = {
      statBlockMode: 'inline',
      statBlock,
      itemCardIds,
      abilityCardIds,
      spellCardIds,
      locationCardIds: [],
    };

    creatureCards.push(
      finalizeCard({
        id: `${PACK_ID}:creature:${m.index}`,
        type: 'creature',
        title: m.name,
        aliases: [],
        tags: ['srd', m.type.toLowerCase()],
        scope: 'global',
        campaignId: null,
        ruleset: '5e-2014',
        rulePackId: PACK_ID,
        isSystem: true,
        body: textToRichDoc(''),
        plainText: '',
        createdAt: NOW,
        updatedAt: NOW,
        data: creatureData,
      }),
    );
  }

  return { creatureCards, abilityCards };
}

/* -------------------------------------------------------------------------- */
/* Main                                                                       */
/* -------------------------------------------------------------------------- */

function main() {
  if (!fs.existsSync(RAW_DIR)) {
    console.error(`Missing SRD raw directory: ${RAW_DIR}`);
    process.exit(1);
  }

  const conditions = buildConditions();
  const ruleSections = buildRuleSections();
  const dmScreen = buildDmScreenQuickPack();
  const { cards: itemCards, weaponMap } = buildItems();
  const { cards: spellCards, spellIdByIndex } = buildSpells();
  const { creatureCards, abilityCards } = buildMonstersAndAbilities(
    weaponMap,
    spellIdByIndex,
  );

  const allCards: Card[] = [
    ...dmScreen.cards,
    ...conditions,
    ...ruleSections,
    ...itemCards,
    ...spellCards,
    ...abilityCards,
    ...creatureCards,
  ];

  const visibleCount = allCards.filter((c) => !c.hiddenInCatalog).length;
  const hiddenCount = allCards.length - visibleCount;

  const packFile: BundledRulePackFile = {
    schemaVersion: 1,
    pack: {
      id: PACK_ID,
      name: 'D&D 5e SRD (2014) + DM Screen',
      ruleset: '5e-2014',
      version: '5.1-cc-by-4.0',
      cardCount: allCards.length,
      importedAt: NOW,
    },
    cards: allCards,
    defaultDmScreenPins: dmScreen.pins,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(packFile), 'utf-8');

  const sizeKb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  console.log(`Generated ${OUT_FILE} (${sizeKb} KiB)`);
  console.log(`  DM Screen quick cards: ${dmScreen.cards.length} (pins: ${dmScreen.pins.length})`);
  console.log(`  Conditions:            ${conditions.length}`);
  console.log(`  Rule Sections:         ${ruleSections.length}`);
  console.log(`  Items (Equip + Magic): ${itemCards.length}`);
  console.log(`  Spells:                ${spellCards.length}`);
  console.log(`  Creatures (Monsters):  ${creatureCards.length}`);
  console.log(`  Abilities (shared/sub):${abilityCards.length} (visible catalog total: ${visibleCount}, hidden subcards: ${hiddenCount})`);
}

main();
