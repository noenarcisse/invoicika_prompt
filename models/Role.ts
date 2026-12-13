export type Role = "qa" | "dev";
export function isRole(r: unknown): r is Role {
    return typeof r === "string" && ["qa", "dev"].includes(r);
}
