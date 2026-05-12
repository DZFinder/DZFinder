module.exports = {
  apps: [
    {
      name: 'agentix-api',
      script: 'node_modules/tsx/dist/cli.mjs',
      args: 'src/index.ts',
      cwd: 'apps/api',
      watch: false
    }
  ]
};