import { validateCatalog, buildProduct } from './lib.mjs';

try {
  const [command = 'validate', slug, variant = 'openai', outDir = 'artifacts', ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error('Too many arguments.');
  let result;
  if (command === 'validate' || command === 'catalogue') {
    if (slug) throw new Error('Validation reads every declared product.');
    result = await validateCatalog();
    if (command === 'catalogue') result = { publisher: result.publisher, products: result.products.map(({ slug, name, version }) => ({ slug, name, version })) };
  } else if (command === 'build' && slug) result = await buildProduct({ slug, variant, outDir });
  else throw new Error('Use validate, catalogue, or build <product-slug> [openai|portable] [relative-output-directory].');
  console.log(JSON.stringify(result, null, 2));
} catch (error) { console.error(error.message); process.exitCode = 1; }
