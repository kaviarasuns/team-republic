const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];
config.resolver.disableHierarchicalLookup = true;
config.resolver.blockList = [
  ...[config.resolver.blockList ?? []].flat(),
  new RegExp(`^${escapeRegExp(path.join(workspaceRoot, ".cache"))}(?:[\\\\/]|$)`),
  /[\\/]node_modules[\\/].+[\\/]android[\\/](?:build|\.gradle)(?:[\\/]|$)/,
];
config.resolver.sourceExts = [...config.resolver.sourceExts, "ts", "tsx"];

module.exports = withUniwindConfig(config, {
  cssEntryFile: "./global.css",
});
