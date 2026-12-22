/**
 * Checks the Portuguese dictionary against the texts the pages use: every t('…') needs a translation with the same
 * {parameters}, and a translation nothing uses is reported. Run with --missing to print the untranslated texts as JSON.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sources = path.join(root, 'resources/js');
const dictionaryFile = path.join(sources, 'lib/locales/pt-BR.ts');

const parse = (file) =>
    ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

const used = new Map();
for (const name of fs.readdirSync(sources, { recursive: true })) {
    if (!/\.tsx?$/.test(name) || name.includes('locales')) continue;
    const file = path.join(sources, name);
    const source = parse(file);
    const visit = (node) => {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't') {
            const [text] = node.arguments;
            if (text && ts.isStringLiteralLike(text) && !used.has(text.text)) {
                const { line } = source.getLineAndCharacterOfPosition(node.getStart());
                used.set(text.text, `${path.relative(root, file).replaceAll('\\', '/')}:${line + 1}`);
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
}

/** Texts the server or a constant writes, translated through a variable: they have no t('…') of their own. */
const dynamic = new Set();
const translated = new Map();
const dictionary = parse(dictionaryFile);
const collect = (node) => {
    if (ts.isPropertyAssignment(node) && ts.isStringLiteralLike(node.initializer)) {
        const key = ts.isStringLiteralLike(node.name) ? node.name.text : node.name.getText();
        if (translated.has(key)) problems.push(`Translated twice: ${JSON.stringify(key)}`);
        translated.set(key, node.initializer.text);
        let owner = node.parent;
        while (owner && !ts.isVariableDeclaration(owner)) owner = owner.parent;
        if (owner?.name.getText() === 'dynamic') dynamic.add(key);
    }
    ts.forEachChild(node, collect);
};
const problems = [];
collect(dictionary);

const params = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort((a, b) => a.localeCompare(b)).join();
const missing = [...used].filter(([key]) => !translated.has(key));
if (process.argv.includes('--missing')) {
    console.log(
        JSON.stringify(
            missing.map(([key]) => key),
            null,
            1,
        ),
    );
    process.exit(0);
}
for (const [key, where] of missing) problems.push(`${where} has no translation: ${JSON.stringify(key)}`);
for (const [key, value] of translated) {
    if (!used.has(key) && !dynamic.has(key)) problems.push(`Nothing uses: ${JSON.stringify(key)}`);
    if (params(key) !== params(value)) problems.push(`Other parameters in the translation of ${JSON.stringify(key)}`);
}
for (const problem of problems) console.error(problem);
console.log(`${used.size} texts, ${translated.size} translations, ${problems.length} problems.`);
process.exit(problems.length ? 1 : 0);
