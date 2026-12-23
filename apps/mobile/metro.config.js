const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// This repo lives in a home directory that also contains local tooling
// (a pinned Node/pnpm install under .tools/). Metro's workspace crawl
// must never descend into it — it is not app code.
const existingBlockList = config.resolver.blockList;
const extraBlockList = [/\.tools\//];
config.resolver = {
  ...config.resolver,
  blockList: Array.isArray(existingBlockList)
    ? [...existingBlockList, ...extraBlockList]
    : existingBlockList instanceof RegExp
      ? new RegExp(`${existingBlockList.source}|${extraBlockList[0].source}`)
      : extraBlockList,
};

module.exports = config;
