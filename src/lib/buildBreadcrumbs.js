/**
 * Build cumulative breadcrumbs from a base and path segments.
 * You can control which segments get links via linkMask (booleans).
 *
 * Example:
 *  buildBreadcrumbs({
 *    base: "/class",
 *    segments: ["DES3090", "Fall-2025", "syllabus"],
 *    labels: ["HOME", "DES3090", "Fall 2025", "Syllabus"],
 *    linkMask: [true, true, true, false] // link HOME, /class/DES3090, /class/DES3090/Fall-2025
 *  })
 */
export function buildBreadcrumbs({
  base = "/",
  segments = [],
  labels = [],
  linkMask = [],
}) {
  const crumbs = [];

  // Always start with HOME at index 0
  const homeLabel = labels[0] || "HOME";
  const homeHref = linkMask[0] === false ? undefined : "/";
  crumbs.push({ label: homeLabel, href: homeHref });

  let acc = base === "/" ? "" : base; // cumulative path

  for (let i = 0; i < segments.length; i++) {
    const seg = String(segments[i] ?? "").trim();
    if (!seg) continue;

    acc += acc.endsWith("/") ? seg : `/${seg}`;

    const label =
      labels[i + 1] != null ? String(labels[i + 1]) : decodeURIComponent(seg);

    const shouldLink =
      linkMask[i + 1] != null ? Boolean(linkMask[i + 1]) : false;

    crumbs.push({ label, href: shouldLink ? acc : undefined });
  }

  return crumbs;
}
