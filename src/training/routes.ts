export type TrainingRoute =
  | { name: "home" }
  | { name: "drills" }
  | { name: "drill"; id: string }
  | { name: "tags" }
  | { name: "quiz" }
  | { name: "cards" }
  | { name: "study" }
  | { name: "study-area"; id: string }
  | { name: "errata" };

export function parseTrainingHash(hash: string): TrainingRoute | null {
  const path = hash.replace(/^#/, "").replace(/\/+$/, "");
  if (path === "/train") return { name: "home" };
  if (path === "/train/drills") return { name: "drills" };
  if (path === "/train/tags") return { name: "tags" };
  if (path === "/train/quiz") return { name: "quiz" };
  if (path === "/train/cards") return { name: "cards" };
  if (path === "/train/study") return { name: "study" };
  if (path === "/train/errata") return { name: "errata" };
  if (path.startsWith("/train/drills/")) {
    const id = decodeURIComponent(path.slice("/train/drills/".length));
    return id.length > 0 ? { name: "drill", id } : { name: "drills" };
  }
  if (path.startsWith("/train/study/")) {
    const id = decodeURIComponent(path.slice("/train/study/".length));
    return id.length > 0 ? { name: "study-area", id } : { name: "study" };
  }
  return null;
}
