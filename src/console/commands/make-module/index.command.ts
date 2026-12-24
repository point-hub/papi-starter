import { BaseCommand, Color } from '@point-hub/express-cli';
import { camelCase, kebabCase, pascalCase, snakeCase, titleCase } from '@point-hub/express-utils';
import fs from 'fs';
import path from 'path';
import pluralize from 'pluralize';

export const stubDir = path.resolve(import.meta.dirname, '../../../../stubs');

export default class MakeModule extends BaseCommand {
  constructor() {
    super({
      name: 'make:module',
      description: 'Make a new module',
      summary: 'Make a new module',
      arguments: [
        { name: 'name', description: 'Name of module' },
      ],
      options: [
        {
          type: 'string',
          flag: '--group',
          description: 'Group of module (optional)',
        },
      ],
    });
  }

  async handle(): Promise<void> {
    const name: string = this.toSingular(this.args['name']); // used for [module_name]
    const names: string = this.toPlural(name); // used for folder names
    const group: string = this.opts['--group']?.toString() ?? '';
    const groupDir = group ? kebabCase(group) : '';
    const moduleDir = path.join(process.cwd(), 'src/modules', groupDir, names);

    if (fs.existsSync(moduleDir)) {
      console.error(Color.red('Module directory already exists'));
      return;
    }

    this.copyStubs(path.join(stubDir, 'module'), moduleDir, name, group);

    // Only register if the stubs generated a router
    if (fs.existsSync(path.join(moduleDir, 'router.ts'))) {
      this.registerRouter(name, names, groupDir);
    }
  }

  replacePlaceholders(text: string, name: string, group: string): string {
    // No group: remove its placeholders and the "/", "_" or "-" after them
    if (!group) {
      text = text.replace(/^.*\/\/ \[if_group\].*(\r?\n|$)/gm, '');
      text = text.replace(/\[group_name\]\[[^\]]+\][/_-]?/g, '');
    } else {
      text = text.replace(/[ \t]*\/\/ \[if_group\]/g, '');
      // A module name that follows a group name in camelCase needs a capital
      text = text.replace(/(\[group_names?\]\[c\]\[module_names?\])\[c\]/g, '$1[p]');
    }

    const targets = [
      ['group_name', group],
      ['module_name', name],
      ['module_names', this.toPlural(name)],
    ];

    for (const [target, value] of targets) {
      if (!value) continue;

      const snake = snakeCase(value);
      const kebab = kebabCase(value);
      const words = snake.split('_');

      const formats = {
        'u': words.join('').toUpperCase(), // PURCHASEORDER
        'u_': snake.toUpperCase(), // PURCHASE_ORDER
        'u-': kebab.toUpperCase(), // PURCHASE-ORDER
        'l': words.join('').toLowerCase(), // purchaseorder
        'l_': snake, // purchase_order
        'l-': kebab, // purchase-order
        'c': camelCase(value), // purchaseOrder
        'p': pascalCase(value), // PurchaseOrder
        't': titleCase(words.join(' ')), // Purchase Order
      };

      for (const [format, result] of Object.entries(formats)) {
        text = text.replaceAll(`[${target}][${format}]`, result);
      }
    }

    return text;
  }

  // Pluralize only the last word: purchase-order -> purchase-orders
  toPlural(value: string): string {
    if (!value) return '';

    const words = snakeCase(value).split('_');
    words.push(pluralize(words.pop()!));

    return words.join('-');
  }

  // Singularize only the last word: purchase-orders -> purchase-order
  toSingular(value: string): string {
    if (!value) return '';

    const words = snakeCase(value).split('_');
    words.push(pluralize.singular(words.pop()!));

    return words.join('-');
  }

  copyStubs(sourceDir: string, targetDir: string, name: string, group: string): void {
    fs.mkdirSync(targetDir, { recursive: true });

    for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
      const sourcePath = path.join(sourceDir, entry.name);
      const targetName = this.replacePlaceholders(entry.name, name, group).replace(/\.stub$/, '');
      const targetPath = path.join(targetDir, targetName);

      if (entry.isDirectory()) {
        this.copyStubs(sourcePath, targetPath, name, group);
      } else {
        const content = fs.readFileSync(sourcePath, 'utf-8');
        fs.writeFileSync(targetPath, this.replacePlaceholders(content, name, group));
        console.info(path.relative(process.cwd(), targetPath), 'has been created');
      }
    }
  }

  createFromStub(stubName: string, targetPath: string, groupDir: string): void {
    // Keep existing files
    if (fs.existsSync(targetPath)) return;

    const content = fs.readFileSync(path.join(stubDir, 'group', stubName), 'utf-8');

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, this.replacePlaceholders(content, '', groupDir));
    console.info(path.relative(process.cwd(), targetPath), 'has been created');
  }

  registerRouter(name: string, names: string, groupDir: string): void {
    const routerPath = path.join(process.cwd(), 'src/router.ts');
    const modulePath = [groupDir, names].filter(Boolean).join('/');
    const routerName = `${camelCase([groupDir, name].filter(Boolean).join('-'))}Router`;
    const importPath = `./modules/${modulePath}/router`;
    const importLine = `import ${routerName} from '${importPath}';`;
    const useLine = `  app.use('/v1/${modulePath}', await ${routerName}(baseRouterInput));`;

    const skip = (reason: string) => {
      console.error(Color.red(`${reason}. Register manually:\n${importLine}\n${useLine}`));
    };

    if (!fs.existsSync(routerPath)) return skip('src/router.ts not found');

    const content = fs.readFileSync(routerPath, 'utf-8');
    const eol = content.includes('\r\n') ? '\r\n' : '\n';
    const lines = content.split(/\r?\n/);

    // Already registered
    if (content.includes(`'${importPath}'`)) return;

    // e.g. a module named "auth" would clash with the existing authRouter
    if (new RegExp(`\\b${routerName}\\b`).test(content)) {
      return skip(`${routerName} is already used`);
    }

    const imports = lines.flatMap((line, index) => {
      const match = line.match(/^import .+ from '(\.\/modules\/[^']+)';/);
      return match ? [{ index, path: match[1]! }] : [];
    });
    const lastUse = lines.findLastIndex((line) => /^\s*app\.use\('\/v1\//.test(line));

    if (!imports.length || lastUse === -1) return skip('Could not find where to insert the router');

    // Keep module imports in alphabetical order
    const next = imports.find((item) => item.path > importPath);
    const importIndex = next ? next.index : imports[imports.length - 1]!.index + 1;

    // Insert the lower line first so importIndex stays correct
    lines.splice(lastUse + 1, 0, useLine);
    lines.splice(importIndex, 0, importLine);

    fs.writeFileSync(routerPath, lines.join(eol));
    console.info(path.relative(process.cwd(), routerPath), 'has been updated');
  }
}