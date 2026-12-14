import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { JSDOM } from 'jsdom';

const [migration, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: wordpress-translation-drafts.mjs MIGRATION_JSON PRIVATE_DRAFT_OUTPUT');
const { tables } = JSON.parse(await readFile(migration,'utf8'));
const server = createServer((request,response) => {
  response.writeHead(200, {'Content-Type':'text/html'});
  response.end('<button id="start">Initialize on-device translator</button>');
}).listen(4193,'127.0.0.1');
await once(server,'listening');
let browser;
const idWords = new Set('yang untuk dari dengan pada dalam dan atau ini adalah mereka dapat menggunakan menjadi juga lebih sebagai bisa akan tidak sebuah tersebut di ke'.split(' '));
const enWords = new Set('the and with from in on for are can or this that their is of it to have will by be more not an use they as'.split(' '));

function language(value) {
  const words = (JSDOM.fragment(value).textContent.toLowerCase().match(/[a-z]+/g) ?? []);
  const id = words.filter((word)=>idWords.has(word)).length;
  const en = words.filter((word)=>enWords.has(word)).length;
  return { source:id>=en?'id':'en',confidence:Math.abs(id-en)<4?'manual_language_check':'heuristic' };
}

try {
  browser = await chromium.launch({channel:'chrome',ignoreDefaultArgs:['--disable-component-update']});
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4193');
  const drafts = [];
  for (const sourceLanguage of ['id','en']) {
    const targetLanguage = sourceLanguage === 'id' ? 'en' : 'id';
    await page.evaluate(({sourceLanguage,targetLanguage}) => {
      document.querySelector('#start').onclick = () => {
        globalThis.translatorReady = Translator.create({sourceLanguage,targetLanguage});
      };
    },{sourceLanguage,targetLanguage});
    await page.locator('#start').click();
    await page.evaluate(async () => { globalThis.translator = await globalThis.translatorReady; });
    for (const row of [...tables.news,...tables.portfolios]) {
      const rich = 'content' in row ? 'content' : 'overview';
      const detected = language(row[rich]);
      if (detected.source !== sourceLanguage) continue;
      const fragment = JSDOM.fragment(row[rich]);
      const walker = fragment.ownerDocument.createTreeWalker(fragment,4);
      const nodes = [];
      while (walker.nextNode()) {
        if (/[\p{L}]{3}/u.test(walker.currentNode.textContent)) nodes.push(walker.currentNode);
      }
      const fields = ['title','excerpt','description','seo_title','seo_description'].filter((field)=>row[field]);
      const values = [...fields.map((field)=>row[field]),...nodes.map((node)=>node.textContent)];
      const translations = await page.evaluate(async (values) => {
        const translate = (value) => globalThis.translator.translate(value.trim());
        const translated = [];
        for(let start=0;start<values.length;start+=6) {
          translated.push(...await Promise.all(values.slice(start,start+6).map(translate)));
        }
        return translated;
      },values);
      const content = {};
      for (const [index, field] of fields.entries()) content[field] = translations[index];
      for (const [index, node] of nodes.entries()) {
        const lead = node.textContent.match(/^\s*/)[0], tail = node.textContent.match(/\s*$/)[0];
        node.textContent = lead + translations[fields.length+index] + tail;
      }
      const root = fragment.ownerDocument.createElement('div');
      root.append(fragment);
      content[rich] = root.innerHTML;
      drafts.push({ id:row.id,slug:row.slug,collection:rich==='content'?'news':'portfolios',source_language:sourceLanguage,
        language_confidence:detected.confidence,target_field:`content_${targetLanguage}`,status:'draft_operator_review_required',content });
      await writeFile(output,JSON.stringify(drafts,null,2)+'\n');
    }
    await page.evaluate(()=>globalThis.translator.destroy());
  }
  console.log(`Prepared ${drafts.length} private translation drafts.`);
} finally {
  if (browser) await browser.close();
  server.close();
}
