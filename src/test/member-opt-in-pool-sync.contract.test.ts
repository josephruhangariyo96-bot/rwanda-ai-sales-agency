import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261207180000_member_opt_in_pool_sync.sql"),
  "utf8",
);
const route = readFileSync(resolve(process.cwd(), "src/routes/_authenticated/crypto.tsx"), "utf8");

describe("member opt-in for future pool telemetry collection", () => {
  it("defaults all existing and new watcher links to manual-only", () => {
    expect(migration).toContain("auto_sync_enabled boolean not null default false");
    expect(migration).toContain("watcher_permission_level smallint not null default 0");
    expect(migration).toContain("watcher_permission_level in (0, 1)");
  });

  it("allows scheduled collection only when the member attests permission level 1", () => {
    expect(migration).toContain("auto_sync_enabled = false or watcher_permission_level = 1");
    expect(migration).toContain("where auto_sync_enabled = true and watcher_permission_level = 1");
    expect(route).toContain('watcher_permission_level: enableAutoSync ? 1 : 0');
    expect(route).toContain('watcher_permission_level: enabled ? 1 : 0');
  });

  it("limits consent updates to the member's own watcher rows", () => {
    expect(migration).toContain("grant update (auto_sync_enabled, watcher_permission_level)");
    expect(migration).toContain("using (user_id = (select auth.uid()))");
    expect(migration).toContain("with check (user_id = (select auth.uid()))");
    expect(route).toContain('.eq("id", id)');
    expect(route).toContain('.eq("user_id", userId)');
  });

  it("does not claim that a collector is running", () => {
    expect(route).toContain("collector ntiratangira");
    expect(route).toContain("manual only");
    expect(route).toContain("collector");
    expect(migration).toContain("no collector is implied to be deployed");
  });
});
