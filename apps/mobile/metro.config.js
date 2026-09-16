// Configures Metro to resolve pnpm workspace packages (@ultimate-tricki/game-core,
// @ultimate-tricki/types, @ultimate-tricki/ui). pnpm installs packages into a
// content-addressable store and symlinks them into node_modules instead of
// copying/hoisting like npm/yarn classic — Metro's default resolver does not
// follow symlinks or read package.json "exports" unless told to.
// See https://docs.expo.dev/guides/monorepos/ (pnpm section).
const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch the whole workspace so edits to packages/* trigger a Metro refresh.
config.watchFolders = [workspaceRoot];

// Resolve modules from this app's node_modules first, then the workspace root's.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Follow the symlinks pnpm creates for workspace:* dependencies.
config.resolver.unstable_enableSymlinks = true;
// @ultimate-tricki/ui exports a "./tokens.css" subpath only reachable via
// package.json "exports" (no "main" fallback for it) — enable exports resolution.
config.resolver.unstable_enablePackageExports = true;

module.exports = config;
