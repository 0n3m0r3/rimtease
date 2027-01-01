export interface DocNavItem {
  label: string;
  href: string; // path relative to site root (e.g. "docs/design-system/identity.html")
  children?: DocNavItem[];
}

export const DOCS_NAV: DocNavItem[] = [
  {
    label: "For creators",
    href: "docs/index.html",
  },
  {
    label: "Design system",
    href: "docs/design-system/index.html",
    children: [
      { label: "Brand, tokens & logos", href: "docs/design-system/identity.html" },
      { label: "Illustration direction", href: "docs/design-system/illustrations.html" },
      { label: "Recurring cast", href: "docs/design-system/cast.html" },
      { label: "In-game guidelines", href: "docs/design-system/in-game.html" },
    ],
  },
  {
    label: "Visual briefs",
    href: "docs/visuals/index.html",
    children: [
      {
        label: "RimTease Body",
        href: "docs/visuals/body.html",
        children: [
          { label: "Health Display integration", href: "docs/visuals/health-display.html" },
        ],
      },
      { label: "RimTease Themes", href: "docs/visuals/themes.html" },
    ],
  },
];

export function flattenDocsNav(items: DocNavItem[] = DOCS_NAV): DocNavItem[] {
  const out: DocNavItem[] = [];
  for (const item of items) {
    out.push(item);
    if (item.children) out.push(...flattenDocsNav(item.children));
  }
  return out;
}

export function findDocTrail(href: string, items: DocNavItem[] = DOCS_NAV): DocNavItem[] {
  for (const item of items) {
    if (item.href === href) return [item];
    if (item.children) {
      const sub = findDocTrail(href, item.children);
      if (sub.length > 0) return [item, ...sub];
    }
  }
  return [];
}
