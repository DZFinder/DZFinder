// Stub for Node.js 'fs' module — not available in browser/extension context
export const readFileSync = () => { throw new Error("fs.readFileSync is not available in browser"); };
export const writeFileSync = () => { throw new Error("fs.writeFileSync is not available in browser"); };
export const existsSync = () => false;
export default { readFileSync, writeFileSync, existsSync };
