import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { getPriority, setPriority } from "node:os";
import { fileURLToPath } from "node:url";

const BUILD_TOOLS = "37.0.0";
const root = fileURLToPath(new URL("..", import.meta.url));

const required = (name: string): string => {
  const value = process.env[name];
  if (value === undefined || value === "") throw new Error(`set ${name}`);
  return value;
};

const apiUrl = new URL(required("EXPO_PUBLIC_API_URL"));
if (apiUrl.protocol !== "https:") throw new Error("EXPO_PUBLIC_API_URL must be an https address");
const sdk = required("ANDROID_HOME");
const keystore = realpathSync(required("ANDROID_KEYSTORE"));
if (keystore.startsWith(`${realpathSync(root)}/android/`)) {
  throw new Error("move ANDROID_KEYSTORE out of android/, which every build deletes");
}
required("ANDROID_KEYSTORE_PASSWORD");
const alias = required("ANDROID_KEY_ALIAS");
const workers = process.env["ANDROID_BUILD_WORKERS"] ?? "2";
if (!/^[1-9][0-9]*$/.test(workers)) throw new Error("ANDROID_BUILD_WORKERS must be a whole number");

setPriority(Math.max(getPriority(), 10));

const run = (cwd: string, command: string, args: readonly string[], env = {}) => {
  const { status } = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (status !== 0) throw new Error(`${command} ${args[0]} failed`);
};

const manifest = `${root}package.json`;
const manifestBeforePrebuild = readFileSync(manifest);
try {
  run(root, "npx", ["expo", "prebuild", "--platform", "android", "--clean", "--no-install"], {
    CI: "1",
  });
} finally {
  writeFileSync(manifest, manifestBeforePrebuild);
}
run(
  `${root}android`,
  "./gradlew",
  [
    ":app:assembleRelease",
    "--no-daemon",
    `--max-workers=${workers}`,
    `-PreactNativeArchitectures=${process.env["ANDROID_ARCHITECTURES"] ?? "armeabi-v7a,arm64-v8a"}`,
  ],
  { NODE_ENV: "production" },
);

const { expo } = JSON.parse(readFileSync(`${root}app.json`, "utf8")) as {
  readonly expo: { readonly version: string; readonly android: { readonly versionCode: number } };
};
const output = `${root}dist/team-republic-${expo.version}-${expo.android.versionCode}.apk`;
mkdirSync(`${root}dist`, { recursive: true });
run(root, `${sdk}/build-tools/${BUILD_TOOLS}/apksigner`, [
  "sign",
  "--ks",
  keystore,
  "--ks-pass",
  "env:ANDROID_KEYSTORE_PASSWORD",
  "--ks-key-alias",
  alias,
  "--v4-signing-enabled",
  "false",
  "--out",
  output,
  `${root}android/app/build/outputs/apk/release/app-release.apk`,
]);
console.log(`wrote ${output}`);
