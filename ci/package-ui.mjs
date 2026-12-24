import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  accessSync,
  copyFileSync,
  cpSync,
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const apps = join(root, "zsphere/apps");
const bff = join(root, "zsphere/bff");
const output = join(root, "dist/ui-release");
const architecture = { x64: "x86_64", arm64: "aarch64" }[process.arch];

if (process.platform !== "linux" || !architecture) {
  throw new Error(
    "Package ZSvirt UI on the target x86_64 or aarch64 Linux build runner.",
  );
}

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: root,
    stdio: "inherit",
    ...options,
  });
}

function git(...args) {
  return run("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function stageWeb(web) {
  const shell = join(apps, "core-shell/dist");
  accessSync(join(shell, "index.html"));
  cpSync(shell, web, { recursive: true });

  for (const app of readdirSync(apps, { withFileTypes: true })) {
    if (
      !app.isDirectory() ||
      app.name === "core-shell" ||
      app.name === "platform-service"
    ) continue;
    const project = join(apps, app.name);
    const manifest = join(project, "package.json");
    if (!existsSync(manifest)) continue;
    const { name } = readJson(manifest);
    const dist = join(project, "dist");
    const { metaData } = readJson(join(dist, "mf-manifest.json"));
    if (name !== `zsv-${app.name}` || metaData.publicPath !== `/${name}/`) {
      throw new Error(
        `Unexpected federation public path for ${name}: ${metaData.publicPath}`,
      );
    }
    accessSync(
      join(dist, metaData.remoteEntry.path, metaData.remoteEntry.name),
    );
    cpSync(dist, join(web, name), {
      recursive: true,
      force: false,
      errorOnExist: true,
    });
  }
}

function stageBff(target, temporary) {
  const dist = join(bff, "dist");
  accessSync(join(dist, "main.js"));
  accessSync(join(dist, "auth/iam1.zsv/Admin.zsv.json"));
  cpSync(dist, join(target, "dist"), { recursive: true });

  // The server generates a GraphQL schema under its working directory at startup.
  mkdirSync(join(target, "src"));
  const prefix = "zsphere/bff/";
  const assets = git(
    "ls-files",
    "-z",
    "--",
    `${prefix}public`,
    `${prefix}db`,
  ).split("\0");
  for (const asset of assets.filter(Boolean)) {
    const destination = join(target, asset.slice(prefix.length));
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(root, asset), destination);
  }

  const deployed = join(temporary, "deployed-bff");
  // pnpm 11 requires this setting to derive a deploy lockfile from the workspace lockfile.
  run("pnpm", [
    "--config.inject-workspace-packages=true",
    "--filter",
    "zsv-bff",
    "--prod",
    "deploy",
    deployed,
  ]);
  renameSync(join(deployed, "node_modules"), join(target, "node_modules"));
}

const commit = git("rev-parse", "HEAD").trim();
const version =
  process.env.ZSV_UI_VERSION || `0.0.0-dev.${commit.slice(0, 12)}`;
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z]+(?:[.-][0-9A-Za-z]+)*)?$/.test(version)) {
  throw new Error(
    "ZSV_UI_VERSION must be a version such as 1.2.0 or 1.2.0-rc.1.",
  );
}

mkdirSync(output, { recursive: true });
const temporary = mkdtempSync(join(output, ".package-"));
try {
  const staging = join(temporary, "staging");
  stageWeb(join(staging, "web"));
  stageBff(join(staging, "bff"), temporary);
  cpSync(join(root, "ci/ui-deploy"), join(staging, "deploy"), {
    recursive: true,
  });
  for (const file of ["LICENSE", "THIRD_PARTY_NOTICES.md"]) {
    copyFileSync(join(root, file), join(staging, file));
  }
  writeFileSync(
    join(staging, "version.json"),
    JSON.stringify(
      { version, commit, platform: "linux", architecture },
      null,
      2,
    ) + "\n",
  );

  const name = `zsvirt-ui-${version}-linux-${architecture}.tar.gz`;
  const archive = join(temporary, name);
  run("tar", ["-czf", archive, "-C", staging, "."]);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(archive)) hash.update(chunk);
  const checksum = `${name}.sha256`;
  writeFileSync(join(temporary, checksum), `${hash.digest("hex")}  ${name}\n`);
  renameSync(archive, join(output, name));
  renameSync(join(temporary, checksum), join(output, checksum));
  console.log(join(output, name));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
