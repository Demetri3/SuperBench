import Workspace from "../../src/Workspace";
export default async function Page({
  params,
}: {
  params: Promise<{ route?: string[] }>;
}) {
  const { route } = await params;
  return <Workspace path={(route || []).join("/")} />;
}
