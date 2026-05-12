import { Project, SyntaxKind } from 'ts-morph';
import * as path from 'path';
import * as fs from 'fs';

const OUTPUT_DIR = path.resolve('packages\\orchestrator\\src\\tools\\imported');

function main() {
    const project = new Project();
    project.addSourceFilesAtPaths(path.join(OUTPUT_DIR, '*.ts'));

    const sourceFiles = project.getSourceFiles();

    let strippedCount = 0;

    for (const sourceFile of sourceFiles) {
        // Strip out all logic inside object literal properties named "handler"
        const objectLiterals = sourceFile.getDescendantsOfKind(SyntaxKind.ObjectLiteralExpression);
        for (const obj of objectLiterals) {
            const prop = obj.getProperty('handler');
            if (prop && prop.getKind() === SyntaxKind.PropertyAssignment) {
                const initializer = prop.asKind(SyntaxKind.PropertyAssignment)?.getInitializer();
                if (initializer && (initializer.getKind() === SyntaxKind.ArrowFunction || initializer.getKind() === SyntaxKind.FunctionExpression)) {
                    const func = initializer.asKindOrThrow(SyntaxKind.ArrowFunction) || initializer.asKindOrThrow(SyntaxKind.FunctionExpression);
                    const body = func.getBody();
                    if (body && body.getKind() === SyntaxKind.Block) {
                        body.replaceWithText('{ throw new Error("Not implemented"); }');
                        strippedCount++;
                    }
                }
            }
        }
        
        // Remove standalone function declarations that aren't exported
        const functions = sourceFile.getFunctions();
        for (const func of functions) {
            if (!func.isExported()) {
                func.remove();
            }
        }
        
        // Remove imports from '@agentix-flow/*' (and anything that was generic mapped)
        const imports = sourceFile.getImportDeclarations();
        for (const imp of imports) {
            const mod = imp.getModuleSpecifierValue();
            if (mod.includes('@agentix-flow') || mod.includes('./utils/stub.ts') || mod.includes('./utils/secure-logger.ts')) {
                imp.remove();
            }
        }

        sourceFile.saveSync();
    }

    console.log(`Successfully stripped \${strippedCount} tool handlers using AST modifications.`);
}

main();
