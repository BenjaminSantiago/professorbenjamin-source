import fs from "fs/promises";
import { notFound } from "next/navigation";
import matter from "gray-matter";
import { markdownToHtml } from "@/lib/markdownToHtml";
import ContentPageFrame from "@/components/ContentPageFrame";
import { buildBreadcrumbs } from "@/lib/buildBreadcrumbs";
import { get__CONTENTpath } from "@/lib/contentPath";

export default async function Page({ params }) {
  const { slug } = await params;

  const filePath = get__CONTENTpath("general", `${slug}.md`);
  if(!filePath) notFound();

  const file = await fs.readFile(filePath, "utf-8").catch(() => null);
  if(!file) notFound();
  const { content, data } = matter(file);
  const html = await markdownToHtml(content);
  const page_title = data.title || slug;
  const short_title = data.titleSHORT ||
    data.titleShort ||
    data.shortTitle ||
    data.short_title ||
    page_title;

  const breadcrumbs = buildBreadcrumbs({
    base: "/general",
    segments: [slug],
    labels: ["HOME", short_title],
    linkMask: [true, false],
  });

  return (
    <ContentPageFrame
      title={page_title}
      tocTitle={short_title}
      html={html}
      breadcrumbs={breadcrumbs}
      showTOC={true}
    />
  );
}
